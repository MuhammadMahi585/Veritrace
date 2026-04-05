"use client";

import { AdminAddUserForm } from "@/components/dashboard/admin-add-user-form";

type Props = {};

export function AdminAddUserClient({}: Props) {
  return (
    <>
      <header className="rounded-xl border border-slate-200 bg-white px-3 py-3 sm:px-4 mb-4">
        <h2 className="font-[var(--font-space-grotesk)] text-2xl font-semibold text-slate-900 sm:text-3xl">Add User</h2>
        <p className="text-sm text-slate-500">Provision a new account into the system</p>
      </header>

      <div className="flex w-full items-center justify-center p-4">
        <div className="w-full max-w-lg">
          <AdminAddUserForm />
        </div>
      </div>
    </>
  );
}
