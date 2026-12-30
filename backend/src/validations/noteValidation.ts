import { z } from "zod";
import { ALLOWED_NOTE_COLORS } from "../models/Note.js";

const title = z
  .string()
  .trim()
  .min(1, "Title cannot be empty")
  .max(200, "Title cannot exceed 200 characters");
const color = z.enum(ALLOWED_NOTE_COLORS);
const tags = z.array(z.string().trim().min(1));
const voiceNote = z
  .string()
  .max(2_800_000, "Voice note exceeds maximum allowed size")
  .regex(
    /^data:audio\/(webm|ogg|mpeg|mp3|mp4|wav|aac)(;codecs=[a-zA-Z0-9.,_-]+)?;base64,[A-Za-z0-9+/=]+$/,
    "Invalid voice note audio format",
  )
  .nullable();

export const createNoteSchema = z.object({
  title,
  content: z.string().default(""),
  pinned: z.boolean().default(false),
  color: color.default("default"),
  tags: tags.default([]),
  voiceNote: voiceNote.optional(),
});

export const updateNoteSchema = z
  .object({
    title: title.optional(),
    content: z.string().optional(),
    pinned: z.boolean().optional(),
    color: color.optional(),
    tags: tags.optional(),
    voiceNote: voiceNote.optional(),
  })
  .refine((data) => Object.keys(data).length > 0, {
    message: "At least one field must be provided for update",
  });

export const noteFilterSchema = z.object({
  tag: z.string().trim().optional(),
  color: color.optional(),
  pinned: z
    .enum(["true", "false"])
    .transform((value) => value === "true")
    .optional(),
  search: z.string().trim().optional(),
});

// Restore and permanent delete name the trash entry they act on, as returned by the trash list
export const trashEntrySchema = z.object({
  deletedAt: z.iso.datetime().transform((value) => new Date(value)),
});

// Moving to trash names the version of the note the client saw
export const softDeleteSchema = z.object({
  updatedAt: z.iso.datetime().transform((value) => new Date(value)),
});
