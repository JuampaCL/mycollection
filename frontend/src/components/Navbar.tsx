"use client";

import React, { useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { Compass, FolderHeart, LogOut, Menu, User as UserIcon, X } from "lucide-react";
import { useAuth } from "@/context/AuthContext";

export function Navbar() {
  const { user, logout, loading } = useAuth();
  const pathname = usePathname();
  const router = useRouter();
  const [mobileOpen, setMobileOpen] = useState(false);

  const handleLogout = async () => {
    await logout();
    setMobileOpen(false);
    router.push("/login");
  };

  const navLinks = [
    { href: "/dashboard", label: "Mis Colecciones", icon: FolderHeart },
    { href: "/explore", label: "Explorar Personas", icon: Compass },
    { href: "/profile", label: "Mi Perfil", icon: UserIcon },
  ];

  return (
    <header className="sticky top-0 z-40 border-b border-[#E7E2DA] bg-[#FAF8F5]/95 backdrop-blur">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4 sm:px-6">
        <Link
          href={user ? "/dashboard" : "/"}
          className="flex items-center gap-2.5 text-lg font-bold tracking-tight text-[#1C1917]"
        >
          <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#C85A32] text-white shadow-sm">
            MC
          </span>
          <span className="font-display">MyCollect</span>
        </Link>

        {!loading && user ? (
          <>
            <nav className="hidden items-center gap-1 md:flex">
              {navLinks.map((item) => {
                const Icon = item.icon;
                const active =
                  pathname === item.href ||
                  (item.href === "/dashboard" && pathname.startsWith("/collections"));
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    className={`flex items-center gap-2 rounded-lg px-3 py-2 text-sm font-medium transition ${
                      active
                        ? "bg-[#1C1917] text-white"
                        : "text-[#57534E] hover:bg-[#EFEAE2] hover:text-[#1C1917]"
                    }`}
                  >
                    <Icon className="h-4 w-4" />
                    {item.label}
                  </Link>
                );
              })}
            </nav>

            <div className="hidden items-center gap-3 md:flex">
              <Link
                href={`/users/${user.username}`}
                className="flex items-center gap-2 rounded-full border border-[#E7E2DA] bg-white px-3 py-1.5 text-xs font-medium text-[#57534E] hover:border-[#C85A32] hover:text-[#1C1917]"
              >
                <span className="flex h-6 w-6 items-center justify-center rounded-full bg-[#F5EBE4] text-[11px] font-bold text-[#C85A32]">
                  {user.display_name.slice(0, 1).toUpperCase()}
                </span>
                <span>@{user.username}</span>
              </Link>
              <button
                type="button"
                onClick={handleLogout}
                className="inline-flex items-center gap-1.5 rounded-lg border border-[#E7E2DA] bg-white px-3 py-1.5 text-sm font-medium text-[#57534E] hover:border-red-300 hover:bg-red-50 hover:text-red-700"
              >
                <LogOut className="h-4 w-4" />
                Salir
              </button>
            </div>

            <button
              type="button"
              onClick={() => setMobileOpen((prev) => !prev)}
              className="rounded-lg border border-[#E7E2DA] bg-white p-2 text-[#1C1917] md:hidden"
              aria-label="Abrir menú"
            >
              {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
            </button>
          </>
        ) : (
          <div className="flex items-center gap-2">
            <Link
              href="/login"
              className="rounded-lg px-3 py-2 text-sm font-medium text-[#57534E] hover:bg-[#EFEAE2] hover:text-[#1C1917]"
            >
              Iniciar sesión
            </Link>
            <Link
              href="/register"
              className="rounded-lg bg-[#C85A32] px-4 py-2 text-sm font-semibold text-white shadow-sm hover:bg-[#AE4924]"
            >
              Crear cuenta
            </Link>
          </div>
        )}
      </div>

      {mobileOpen && user && (
        <div className="border-t border-[#E7E2DA] bg-white px-4 py-3 md:hidden">
          <div className="mb-2 flex items-center justify-between border-b border-[#EFEAE2] pb-2 text-xs text-[#57534E]">
            <span>
              Conectado como <strong className="text-[#1C1917]">@{user.username}</strong>
            </span>
            <Link
              href={`/users/${user.username}`}
              onClick={() => setMobileOpen(false)}
              className="font-medium text-[#C85A32]"
            >
              Ver mi vista pública
            </Link>
          </div>
          <div className="flex flex-col gap-1">
            {navLinks.map((item) => {
              const Icon = item.icon;
              const active = pathname === item.href;
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  onClick={() => setMobileOpen(false)}
                  className={`flex items-center gap-2 rounded-lg px-3 py-2 text-sm font-medium ${
                    active ? "bg-[#1C1917] text-white" : "text-[#1C1917] hover:bg-[#FAF8F5]"
                  }`}
                >
                  <Icon className="h-4 w-4" />
                  {item.label}
                </Link>
              );
            })}
            <button
              type="button"
              onClick={handleLogout}
              className="mt-1 flex items-center gap-2 rounded-lg px-3 py-2 text-left text-sm font-medium text-red-700 hover:bg-red-50"
            >
              <LogOut className="h-4 w-4" />
              Cerrar sesión
            </button>
          </div>
        </div>
      )}
    </header>
  );
}
