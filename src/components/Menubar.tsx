import { useEffect, useRef, useState } from "react";
import { Icon } from "./Icon";
export interface MenuItem {
  label?: string;
  shortcut?: string;
  icon?: string;
  disabled?: boolean;
  checked?: boolean;
  action?: string;
  children?: MenuItem[];
  separator?: boolean;
}
export interface Menu {
  label: string;
  items: MenuItem[];
}
function MenuList({
  items,
  onAction,
  sub = false,
}: {
  items: MenuItem[];
  onAction: (action: string) => void;
  sub?: boolean;
}) {
  const [hover, setHover] = useState<number | null>(null);
  return (
    <div role="menu" className={"menu-popup" + (sub ? " submenu" : "")}>
      {items.map((item, i) =>
        item.separator ? (
          <div key={i} role="separator" className="menu-separator" />
        ) : (
          <div
            key={i}
            className="menu-entry"
            onMouseEnter={() => setHover(i)}
            onMouseLeave={() => setHover(null)}
          >
            <button
              role="menuitem"
              disabled={item.disabled}
              aria-haspopup={item.children ? true : undefined}
              onClick={() => {
                if (item.action) onAction(item.action);
              }}
              className={hover === i ? "hover" : ""}
            >
              <span className="menu-icon">
                {item.checked ? (
                  "✓"
                ) : item.icon ? (
                  <Icon name={item.icon} />
                ) : null}
              </span>
              <span>{item.label}</span>
              <span className="shortcut">{item.shortcut}</span>
              {item.children && <span className="menu-arrow" />}
            </button>
            {item.children && hover === i && (
              <MenuList items={item.children} onAction={onAction} sub />
            )}
          </div>
        ),
      )}
    </div>
  );
}
export function Menubar({
  menus,
  onAction,
}: {
  menus: Menu[];
  onAction: (action: string) => void;
}) {
  const [open, setOpen] = useState<number | null>(null),
    root = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const close = (e: PointerEvent) => {
      if (!root.current?.contains(e.target as Node)) setOpen(null);
    };
    const key = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(null);
    };
    window.addEventListener("pointerdown", close);
    window.addEventListener("keydown", key);
    return () => {
      window.removeEventListener("pointerdown", close);
      window.removeEventListener("keydown", key);
    };
  }, []);
  return (
    <nav className="menubar" aria-label="主菜单" ref={root}>
      {menus.map((menu, i) => (
        <div
          className="menu-root"
          key={menu.label}
          onMouseEnter={() => {
            if (open !== null) setOpen(i);
          }}
        >
          <button
            className={open === i ? "active" : ""}
            aria-expanded={open === i}
            aria-haspopup="menu"
            onClick={() => setOpen(open === i ? null : i)}
          >
            {menu.label}
          </button>
          {open === i && (
            <MenuList
              items={menu.items}
              onAction={(action) => {
                setOpen(null);
                onAction(action);
              }}
            />
          )}
        </div>
      ))}
    </nav>
  );
}
