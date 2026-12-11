package main

import (
	"errors"
	"fmt"
	"io/fs"
	"mime"
	"net"
	"net/http"
	"os"
	"os/exec"
	"path/filepath"
	"strings"
	"time"
)

const addr = "127.0.0.1:41781"
const localURL = "http://" + addr + "/"

func serveSite(root *os.Root) http.HandlerFunc {
	return func(w http.ResponseWriter, r *http.Request) {
		h := w.Header()
		h.Set("Cross-Origin-Opener-Policy", "same-origin")
		h.Set("Cross-Origin-Embedder-Policy", "require-corp")
		h.Set("X-Content-Type-Options", "nosniff")
		if r.Host != addr {
			http.Error(w, "Unexpected Host", http.StatusForbidden)
			return
		}
		if r.Method != http.MethodGet && r.Method != http.MethodHead {
			h.Set("Allow", "GET, HEAD")
			http.Error(w, "Read-only", http.StatusMethodNotAllowed)
			return
		}
		name := strings.TrimPrefix(r.URL.Path, "/")
		if name == "" {
			name = "index.html"
		}
		if !fs.ValidPath(name) || strings.ContainsAny(name, "\\:") {
			http.NotFound(w, r)
			return
		}
		for _, part := range strings.Split(name, "/") {
			if strings.HasPrefix(part, ".") {
				http.NotFound(w, r)
				return
			}
		}
		file, err := root.Open(name)
		if err != nil {
			http.NotFound(w, r)
			return
		}
		defer file.Close()
		info, err := file.Stat()
		if err != nil || !info.Mode().IsRegular() {
			http.NotFound(w, r)
			return
		}
		switch filepath.Ext(name) {
		case ".wasm":
			h.Set("Content-Type", "application/wasm")
		case ".js":
			h.Set("Content-Type", "text/javascript; charset=utf-8")
		case ".css":
			h.Set("Content-Type", "text/css; charset=utf-8")
		default:
			if media := mime.TypeByExtension(filepath.Ext(name)); media != "" {
				h.Set("Content-Type", media)
			}
		}
		if name == "index.html" {
			h.Set("Cache-Control", "no-cache")
		}
		http.ServeContent(w, r, info.Name(), info.ModTime(), file)
	}
}

func run() error {
	bin, err := os.Executable()
	if err != nil {
		return err
	}
	root, err := os.OpenRoot(filepath.Join(filepath.Dir(bin), "www"))
	if err != nil {
		return fmt.Errorf("could not find the www folder; extract the entire ZIP: %w", err)
	}
	defer root.Close()
	for _, name := range []string{"index.html", "toolchain/clang.wasm", "toolchain/lld.wasm", "toolchain/sysroot.tar"} {
		if stat, err := root.Stat(name); err != nil || !stat.Mode().IsRegular() {
			return fmt.Errorf("missing %s; extract the entire ZIP again", name)
		}
	}
	listener, err := net.Listen("tcp4", addr)
	if err != nil {
		return fmt.Errorf("cannot bind %s; close other copies running on that port: %w", addr, err)
	}
	defer listener.Close()

	fmt.Println("Dev-C++ Web Edition (local / offline)")
	fmt.Println(localURL)
	fmt.Println("Keep this window open. Press Ctrl+C to stop.")
	if os.Getenv("DEVCPP_NO_BROWSER") != "1" {
		system := filepath.Join(os.Getenv("SystemRoot"), "System32")
		exe := filepath.Join(system, "rundll32.exe")
		dll := filepath.Join(system, "url.dll")
		if err := exec.Command(exe, dll+",FileProtocolHandler", localURL).Start(); err != nil {
			fmt.Println("Could not open your browser automatically; open the address above.")
		}
	}

	server := &http.Server{
		Handler: serveSite(root), ReadHeaderTimeout: 5 * time.Second,
		IdleTimeout: 30 * time.Second, MaxHeaderBytes: 16 * 1024,
	}
	if err := server.Serve(listener); !errors.Is(err, http.ErrServerClosed) {
		return err
	}
	return nil
}

func main() {
	if err := run(); err != nil {
		fmt.Fprintln(os.Stderr, "Dev-C++:", err)
		os.Exit(1)
	}
}
