import { z } from "zod";

const lienBloc = z.union([
  z.strictObject({ label: z.string(), href: z.string(), departement: z.string().optional() }),
  z.strictObject({ label: z.string(), outil: z.string(), departement: z.string().optional() }),
]);

const bloc = z.discriminatedUnion("type", [
  z.strictObject({ type: z.literal("texte"), texte: z.string(), gras: z.boolean().optional() }),
  z.strictObject({ type: z.literal("titre"), texte: z.string() }),
  z.strictObject({ type: z.literal("sous-titre"), texte: z.string() }),
  z.strictObject({ type: z.literal("liste"), elements: z.array(z.string()).min(1) }),
  z.strictObject({ type: z.literal("astuce"), texte: z.string() }),
  z.strictObject({ type: z.literal("citation"), texte: z.string(), auteur: z.string().optional() }),
  z.strictObject({
    type: z.literal("tableau"),
    legende: z.string(),
    entetes: z.array(z.string()).min(1),
    lignes: z.array(z.array(z.string())).min(1),
  }),
  z.strictObject({ type: z.literal("liens"), liens: z.array(lienBloc).min(1) }),
  z.strictObject({
    type: z.literal("image"),
    src: z.string().startsWith("/"),
    alt: z.string(),
    largeur: z.number().int().positive(),
    hauteur: z.number().int().positive(),
    legende: z.string().optional(),
    telecharger: z.string().optional(),
  }),
  z.strictObject({ type: z.literal("affiche") }),
]);

/** Image posée dans un message, copiée avec lui : le QR code d'un article de bulletin. */
const paragrapheImage = z.strictObject({
  image: z.string().startsWith("/"),
  alt: z.string(),
  largeur: z.number().int().positive(),
  hauteur: z.number().int().positive(),
});

const message = z.strictObject({
  id: z.string(),
  title: z.string(),
  paragraphes: z.array(z.union([z.string(), paragrapheImage])).min(1),
  contact: z.boolean().optional(),
  note: z.string().optional(),
});

export const schemaContenuOutil = z.strictObject({
  lead: z.string(),
  blocs: z.array(bloc).optional(),
  messages: z.array(message).default([]),
  suite: z
    .strictObject({
      title: z.string(),
      liens: z.array(z.strictObject({ texte: z.string(), outil: z.string() })).min(1),
    })
    .optional(),
});

export type LienBloc = z.infer<typeof lienBloc>;
export type BlocOutil = z.infer<typeof bloc>;
export type ParagrapheImage = z.infer<typeof paragrapheImage>;
/** Texte, intertitre (`# `, `## `) ou image ; `**…**` met en gras dans un texte. */
export type ParagrapheMessage = string | ParagrapheImage;
export type MessageOutil = z.infer<typeof message>;
export type ContenuOutil = z.infer<typeof schemaContenuOutil>;
