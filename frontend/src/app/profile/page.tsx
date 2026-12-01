"use client";

import React, { useState } from "react";
import { Check, Copy, ExternalLink, KeyRound, Loader2 } from "lucide-react";
import Link from "next/link";
import { AuthGuard } from "@/components/AuthGuard";
import { ImagePicker } from "@/components/ImagePicker";
import { useAuth } from "@/context/AuthContext";
import { apiRequest } from "@/lib/api";
import type { ImageSourceType, User } from "@/lib/types";

function ProfileContent() {
  const { user, setUser } = useAuth();

  const [displayName, setDisplayName] = useState(user?.display_name ?? "");
  const [username, setUsername] = useState(user?.username ?? "");
  const [bio, setBio] = useState(user?.bio ?? "");
  const [avatarUrl, setAvatarUrl] = useState(user?.avatar_url ?? "");
  const [avatarSource, setAvatarSource] = useState<ImageSourceType>(
    user?.avatar_url ? "url" : "none"
  );

  const [savingProfile, setSavingProfile] = useState(false);
  const [profileMsg, setProfileMsg] = useState<string | null>(null);
  const [profileErr, setProfileErr] = useState<string | null>(null);

  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [savingPass, setSavingPass] = useState(false);
  const [passMsg, setPassMsg] = useState<string | null>(null);
  const [passErr, setPassErr] = useState<string | null>(null);

  const [copied, setCopied] = useState(false);

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setProfileMsg(null);
    setProfileErr(null);
    setSavingProfile(true);
    try {
      const updated = await apiRequest<User>("/api/v1/auth/me", {
        method: "PATCH",
        body: JSON.stringify({
          display_name: displayName,
          username,
          bio,
          avatar_url: avatarUrl,
        }),
      });
      setUser(updated);
      setProfileMsg("Perfil actualizado correctamente.");
    } catch (err) {
      setProfileErr(
        err instanceof Error ? err.message : "No se pudo actualizar el perfil."
      );
    } finally {
      setSavingProfile(false);
    }
  };

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setPassMsg(null);
    setPassErr(null);
    setSavingPass(true);
    try {
      await apiRequest("/api/v1/auth/change-password", {
        method: "POST",
        body: JSON.stringify({
          current_password: currentPassword,
          new_password: newPassword,
        }),
      });
      setCurrentPassword("");
      setNewPassword("");
      setPassMsg("Contraseña actualizada correctamente.");
    } catch (err) {
      setPassErr(
        err instanceof Error
          ? err.message
          : "No se pudo cambiar la contraseña."
      );
    } finally {
      setSavingPass(false);
    }
  };

  const copyProfileLink = async () => {
    if (!user) return;
    const url = `${window.location.origin}/users/${user.username}`;
    await navigator.clipboard.writeText(url);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="mx-auto max-w-3xl space-y-6 px-4 py-8 sm:px-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-3xl font-bold text-[#1C1917]">
            Mi Perfil
          </h1>
          <p className="mt-1 text-sm text-[#57534E]">
            Personaliza cómo te ven tus contactos cuando buscan tus colecciones.
          </p>
        </div>
        {user && (
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={copyProfileLink}
              className="inline-flex items-center gap-1.5 rounded-xl border border-[#E7E2DA] bg-white px-3.5 py-2 text-xs font-semibold text-[#1C1917] hover:bg-[#FAF8F5]"
            >
              {copied ? (
                <>
                  <Check className="h-3.5 w-3.5 text-emerald-600" />
                  Enlace copiado
                </>
              ) : (
                <>
                  <Copy className="h-3.5 w-3.5" />
                  Copiar enlace de mi perfil
                </>
              )}
            </button>
            <Link
              href={`/users/${user.username}`}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#1C1917] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#34302D]"
            >
              Ver mi perfil
              <ExternalLink className="h-3.5 w-3.5" />
            </Link>
          </div>
        )}
      </div>

      <form
        onSubmit={handleSaveProfile}
        className="space-y-4 rounded-3xl border border-[#E7E2DA] bg-white p-6 shadow-xs"
      >
        <h2 className="font-display text-lg font-bold text-[#1C1917]">
          Datos de perfil
        </h2>

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="mb-1 block text-sm font-medium text-[#1C1917]">
              Nombre visible
            </label>
            <input
              type="text"
              required
              minLength={2}
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
              className="w-full rounded-xl border border-[#E7E2DA] px-3.5 py-2.5 text-sm focus:border-[#C85A32] focus:outline-none"
            />
          </div>

          <div>
            <label className="mb-1 block text-sm font-medium text-[#1C1917]">
              Nombre de usuario
            </label>
            <div className="flex items-center rounded-xl border border-[#E7E2DA] px-3 focus-within:border-[#C85A32]">
              <span className="text-sm text-[#78716C]">@</span>
              <input
                type="text"
                required
                minLength={3}
                maxLength={30}
                value={username}
                onChange={(e) =>
                  setUsername(e.target.value.toLowerCase().replace(/\s+/g, ""))
                }
                className="w-full bg-transparent px-1.5 py-2.5 text-sm focus:outline-none"
              />
            </div>
          </div>
        </div>

        <div>
          <label className="mb-1 block text-sm font-medium text-[#1C1917]">
            Bio / Preferencias de regalo
          </label>
          <textarea
            rows={3}
            maxLength={500}
            value={bio}
            onChange={(e) => setBio(e.target.value)}
            placeholder="Ej. Me encantan las ediciones en vinilo de 180g y novelas de ciencia ficción en español..."
            className="w-full rounded-xl border border-[#E7E2DA] px-3.5 py-2.5 text-sm focus:border-[#C85A32] focus:outline-none"
          />
        </div>

        <ImagePicker
          label="Foto de perfil (opcional)"
          value={avatarUrl}
          imageSource={avatarSource}
          title={displayName}
          onChange={(url, src) => {
            setAvatarUrl(url);
            setAvatarSource(src);
          }}
        />

        {profileErr && (
          <p className="rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
            {profileErr}
          </p>
        )}
        {profileMsg && (
          <p className="rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs text-emerald-800">
            {profileMsg}
          </p>
        )}

        <div className="flex justify-end">
          <button
            type="submit"
            disabled={savingProfile}
            className="inline-flex items-center gap-2 rounded-xl bg-[#C85A32] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#AE4924] disabled:opacity-60"
          >
            {savingProfile && <Loader2 className="h-4 w-4 animate-spin" />}
            Guardar perfil
          </button>
        </div>
      </form>

      <form
        onSubmit={handleChangePassword}
        className="space-y-4 rounded-3xl border border-[#E7E2DA] bg-white p-6 shadow-xs"
      >
        <div className="flex items-center gap-2">
          <KeyRound className="h-5 w-5 text-[#C85A32]" />
          <h2 className="font-display text-lg font-bold text-[#1C1917]">
            Cambiar contraseña
          </h2>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="mb-1 block text-sm font-medium text-[#1C1917]">
              Contraseña actual
            </label>
            <input
              type="password"
              required
              value={currentPassword}
              onChange={(e) => setCurrentPassword(e.target.value)}
              className="w-full rounded-xl border border-[#E7E2DA] px-3.5 py-2.5 text-sm focus:border-[#C85A32] focus:outline-none"
            />
          </div>

          <div>
            <label className="mb-1 block text-sm font-medium text-[#1C1917]">
              Nueva contraseña
            </label>
            <input
              type="password"
              required
              minLength={6}
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              className="w-full rounded-xl border border-[#E7E2DA] px-3.5 py-2.5 text-sm focus:border-[#C85A32] focus:outline-none"
            />
          </div>
        </div>

        {passErr && (
          <p className="rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
            {passErr}
          </p>
        )}
        {passMsg && (
          <p className="rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs text-emerald-800">
            {passMsg}
          </p>
        )}

        <div className="flex justify-end">
          <button
            type="submit"
            disabled={savingPass}
            className="inline-flex items-center gap-2 rounded-xl border border-[#E7E2DA] bg-[#1C1917] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#34302D] disabled:opacity-60"
          >
            {savingPass && <Loader2 className="h-4 w-4 animate-spin" />}
            Actualizar contraseña
          </button>
        </div>
      </form>
    </div>
  );
}

export default function ProfilePage() {
  return (
    <AuthGuard>
      <ProfileContent />
    </AuthGuard>
  );
}
