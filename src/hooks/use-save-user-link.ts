"use client";

import { trpc } from "@/lib/trpc/client";

export function useSaveUserLink() {
  const utils = trpc.useUtils();

  return trpc.user.links.create.useMutation({
    async onSuccess() {
      await utils.user.links.list.invalidate();
    },
  });
}
