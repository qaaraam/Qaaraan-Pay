"use client";
import { startTransition, useActionState, useRef, useState } from "react";
import { Alert, Avatar, Button } from "@/components/ui";
import { useT } from "@/i18n/client";
import { removeAvatarAction, setAvatarAction } from "./profile-actions";

const SIZE = 320;
const MAX_BYTES = 300 * 1024;

/** Crops the photo to a centred square and returns it as a small JPEG data URL. */
async function squarePhoto(file: File): Promise<string> {
  const bitmap = await createImageBitmap(file);
  const side = Math.min(bitmap.width, bitmap.height);
  const sx = (bitmap.width - side) / 2;
  const sy = (bitmap.height - side) / 2;
  const canvas = document.createElement("canvas");
  canvas.width = SIZE;
  canvas.height = SIZE;
  canvas.getContext("2d")!.drawImage(bitmap, sx, sy, side, side, 0, 0, SIZE, SIZE);
  let quality = 0.85;
  let dataUrl = canvas.toDataURL("image/jpeg", quality);
  // A very detailed photo can still come out large even at this size; drop the quality a little more.
  while (dataUrl.length * 0.75 > MAX_BYTES && quality > 0.35) {
    quality -= 0.15;
    dataUrl = canvas.toDataURL("image/jpeg", quality);
  }
  return dataUrl;
}

export function AvatarUpload({ name, image }: { name: string; image: string | null }) {
  const t = useT();
  const [preview, setPreview] = useState<string | null>(image);
  const [pickError, setPickError] = useState("");
  const [setState, setAction, setPending] = useActionState(setAvatarAction, null);
  const [removeState, removeAction, removePending] = useActionState(removeAvatarAction, null);
  const inputRef = useRef<HTMLInputElement>(null);

  async function onPick(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (inputRef.current) inputRef.current.value = "";
    if (!file) return;
    setPickError("");
    try {
      const dataUrl = await squarePhoto(file);
      setPreview(dataUrl);
      const form = new FormData();
      form.set("image", dataUrl);
      startTransition(() => setAction(form));
    } catch {
      setPickError(t("profile.errFile"));
    }
  }

  const state = setState ?? removeState;

  return (
    <div className="flex flex-wrap items-center gap-4">
      <Avatar name={name} image={preview} size={72} />
      <div className="grid gap-2">
        <label className="inline-block w-fit cursor-pointer rounded-lg border border-line bg-white px-3 py-2 text-center font-semibold hover:bg-soft">
          {setPending ? t("common.saving") : t("profile.change")}
          <input
            ref={inputRef}
            type="file"
            accept="image/jpeg,image/png,image/webp,image/heic"
            onChange={onPick}
            disabled={setPending}
            className="sr-only"
          />
        </label>
        {preview && (
          <Button
            type="button"
            variant="plain"
            className="min-h-11 w-fit rounded-lg px-3 py-2 font-semibold"
            disabled={removePending}
            onClick={() => {
              setPreview(null);
              startTransition(() => removeAction(new FormData()));
            }}
          >
            {removePending ? t("common.saving") : t("profile.remove")}
          </Button>
        )}
      </div>
      {pickError && <Alert>{pickError}</Alert>}
      {state?.message && <Alert tone={state.ok ? "good" : "bad"}>{state.message}</Alert>}
    </div>
  );
}
