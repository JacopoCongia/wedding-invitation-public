import { doc, getDoc } from "firebase/firestore/lite";
import { type WeddingContent } from "../types/content";
import { db } from "./firebase";
import { parseContent } from "./weddingText";
import { withTimeout } from "./withTimeout";

export const fetchContent = async (
  weddingId: string,
): Promise<WeddingContent> => {
  const wedding = await withTimeout(getDoc(doc(db, "weddings", weddingId)));
  return parseContent(wedding.data()?.content);
};
