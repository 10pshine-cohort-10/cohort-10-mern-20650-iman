import { Router } from "express";
import { noteController } from "../controllers/noteController.js";
import { protect } from "../middleware/auth.js";
import { requireTrustedOrigin } from "../middleware/csrf.js";
import { validateBody, validateQuery } from "../middleware/validate.js";
import {
  createNoteSchema,
  updateNoteSchema,
  noteFilterSchema,
  permanentDeleteSchema,
} from "../validations/noteValidation.js";

const router = Router();

router.use(protect);

// The auth cookie is sent cross-site in production (SameSite=None), so every
// state-changing request must come from the configured frontend origin.
router.use((req, res, next) => {
  if (req.method === "GET" || req.method === "HEAD" || req.method === "OPTIONS") return next();
  requireTrustedOrigin(req, res, next);
});

// "/trash" has to be registered before "/:id" or it would be treated as an id
router.get("/trash", noteController.listTrash);
router.post("/:id/restore", noteController.restore);
router.delete(
  "/:id/permanent",
  validateQuery(permanentDeleteSchema),
  noteController.permanentDelete,
);

router.get("/", validateQuery(noteFilterSchema), noteController.list);
router.post("/", validateBody(createNoteSchema), noteController.create);
router.get("/:id", noteController.getById);
router.put("/:id", validateBody(updateNoteSchema), noteController.update);
router.delete("/:id", noteController.softDelete);

export default router;
