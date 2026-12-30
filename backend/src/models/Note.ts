import mongoose, { Schema, type Document, type Model } from "mongoose";

export const ALLOWED_NOTE_COLORS = [
  "default",
  "red",
  "orange",
  "yellow",
  "green",
  "teal",
  "blue",
  "purple",
  "pink",
  "brown",
  "gray",
] as const;

export type NoteColor = (typeof ALLOWED_NOTE_COLORS)[number];

export interface INote extends Document {
  _id: mongoose.Types.ObjectId;
  user: mongoose.Types.ObjectId;
  title: string;
  content: string;
  plainText: string;
  pinned: boolean;
  color: NoteColor;
  tags: string[];
  voiceNote?: string | null;
  shareToken?: string;
  isShared: boolean;
  deletedAt: Date | null;
  lastDeletedAt?: Date;
  createdAt: Date;
  updatedAt: Date;
}

const noteSchema = new Schema<INote>(
  {
    user: {
      type: Schema.Types.ObjectId,
      ref: "User",
      required: [true, "Note must belong to a user"],
    },
    title: {
      type: String,
      required: [true, "Title is required"],
      trim: true,
      maxlength: [200, "Title cannot exceed 200 characters"],
    },
    content: {
      type: String,
      default: "",
    },
    plainText: {
      type: String,
      default: "",
    },
    pinned: {
      type: Boolean,
      default: false,
    },
    color: {
      type: String,
      enum: {
        values: ALLOWED_NOTE_COLORS,
        message: "{VALUE} is not a valid note color",
      },
      default: "default",
    },
    tags: {
      type: [String],
      default: [],
      set: (tags: string[]) => tags.map((t) => t.trim().toLowerCase()).filter((t) => t.length > 0),
    },
    voiceNote: {
      type: String,
      default: null,
    },
    shareToken: {
      type: String,
    },
    isShared: {
      type: Boolean,
      default: false,
    },
    deletedAt: {
      type: Date,
      default: null,
    },
    // Kept after restore so the next trash gets a later deletedAt
    lastDeletedAt: {
      type: Date,
      select: false,
    },
  },
  {
    timestamps: true,
    toJSON: {
      transform: (_doc, ret: Record<string, unknown>) => {
        delete ret.__v;
        return ret;
      },
    },
  },
);

// Dashboard list: active notes per user, pinned first, newest first
noteSchema.index({ user: 1, deletedAt: 1, pinned: -1, updatedAt: -1 });
noteSchema.index({ user: 1, tags: 1 });
noteSchema.index({ title: "text", plainText: "text" });
// Only notes that actually have a token take part in the unique constraint
noteSchema.index(
  { shareToken: 1 },
  { unique: true, partialFilterExpression: { shareToken: { $type: "string" } } },
);
// Trashed notes are purged by MongoDB 30 days after deletedAt
export const TRASH_TTL_SECONDS = 30 * 24 * 60 * 60;
noteSchema.index({ deletedAt: 1 }, { expireAfterSeconds: TRASH_TTL_SECONDS });

export const Note: Model<INote> = mongoose.model<INote>("Note", noteSchema);
