"use client";

import { useActionState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { createFolder, deleteFolder, type FormState } from "@/app/actions";
import type { Folder } from "@/lib/data";

export default function FolderManager({ folders }: { folders: Folder[] }) {
  const [state, action, pending] = useActionState(createFolder, {} as FormState);
  const [deleting, start] = useTransition();
  const router = useRouter();
  return (
    <details className="panel">
      <summary>Manage folders</summary>
      <form action={action}>
        <input name="name" placeholder="Folder name" required aria-label="Folder name" />
        <button className="primary" disabled={pending}>New folder</button>
        {state.error && <span className="error">{state.error}</span>}
        {state.message && <span className="ok">{state.message}</span>}
      </form>
      {folders.filter((f) => f.name !== "Favorites").map((f) => (
        <p key={f.id}>
          {f.name} ({f.items.length}){" "}
          <button className="danger" disabled={deleting} onClick={() => {
            if (confirm(`Delete the folder “${f.name}”? Supplies stay in your library.`)) start(async () => { await deleteFolder(f.id); router.refresh(); });
          }}>Delete folder</button>
        </p>
      ))}
    </details>
  );
}
