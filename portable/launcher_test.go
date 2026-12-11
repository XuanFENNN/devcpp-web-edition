package main

import (
	"net/http/httptest"
	"os"
	"path/filepath"
	"testing"
)

func TestLocalStaticOnly(t *testing.T) {
	dir := t.TempDir()
	for name, content := range map[string]string{"index.html": "TEST", "sample.wasm": "WASM", ".hidden": "hidden"} {
		if err := os.WriteFile(filepath.Join(dir, name), []byte(content), 0600); err != nil {
			t.Fatal(err)
		}
	}
	root, err := os.OpenRoot(dir)
	if err != nil {
		t.Fatal(err)
	}
	defer root.Close()
	for _, tc := range []struct {
		method, path, host string
		status             int
		mime               string
	}{
		{"GET", "/", addr, 200, "text/html; charset=utf-8"},
		{"HEAD", "/sample.wasm", addr, 200, "application/wasm"},
		{"POST", "/", addr, 405, ""},
		{"GET", "/", "wrong.example", 403, ""},
		{"GET", "/missing", addr, 404, ""},
		{"GET", "/.hidden", addr, 404, ""},
		{"GET", "/../index.html", addr, 404, ""},
	} {
		r := httptest.NewRequest(tc.method, "http://"+tc.host+tc.path, nil)
		res := httptest.NewRecorder()
		serveSite(root).ServeHTTP(res, r)
		if res.Code != tc.status {
			t.Errorf("%s: got %d want %d", tc.path, res.Code, tc.status)
		}
		if tc.mime != "" && res.Header().Get("Content-Type") != tc.mime {
			t.Errorf("%s: MIME %q", tc.path, res.Header().Get("Content-Type"))
		}
		if res.Header().Get("Cross-Origin-Opener-Policy") != "same-origin" || res.Header().Get("Cross-Origin-Embedder-Policy") != "require-corp" {
			t.Fatal("missing isolation headers")
		}
		if tc.method == "HEAD" && res.Body.Len() != 0 {
			t.Fatal("HEAD returned an unexpected body")
		}
	}
}
