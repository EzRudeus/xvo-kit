import { PDF } from "@libpdf/core";

export async function run(
  key,
  [owner, password, confirm],
  [file],
  send,
  valid,
) {
  if (!owner) throw Error("Enter the current owner password.");
  if (key === 143) {
    if (
      !password ||
      password.length < 12 ||
      new TextEncoder().encode(password).length > 127
    )
      throw Error("Use at least 12 characters and at most 127 UTF-8 bytes.");
    if (password !== confirm) throw Error("The new passwords do not match.");
    if (password === owner) throw Error("Choose a different open password.");
  }
  const pdf = await PDF.load(new Uint8Array(await file.arrayBuffer()));
  if (!pdf.isEncrypted) throw Error("This document is already unprotected.");
  const access = pdf.authenticate(owner);
  if (!access.authenticated || !access.isOwner)
    throw Error(
      "The owner password is required. A reader password is not enough.",
    );
  if (!valid()) return;
  if (key === 141) pdf.removeProtection();
  else
    pdf.setProtection({
      userPassword: password,
      ownerPassword: owner,
      permissions: access.permissions,
      algorithm: "AES-256",
    });
  const bytes = await pdf.save();
  const check = await PDF.load(bytes);
  if (
    key === 141
      ? check.isEncrypted
      : !check.isEncrypted || !check.authenticate(password).authenticated
  )
    throw Error("Could not verify the saved document.");
  send(
    new Blob([bytes], { type: "application/pdf" }),
    file.name.replace(/\.pdf$/i, "") +
      (key === 141 ? "-unlocked.pdf" : "-updated.pdf"),
  );
}
