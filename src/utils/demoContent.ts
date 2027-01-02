import { type WeddingContent } from "../types/content";

// The demo's version of the wedding's own text. Luca and Giulia are made up.

const CONTENT: WeddingContent = {
  it: {
    us: "Ciao! Siamo Luca & Giulia. La nostra storia è iniziata cinque anni fa con un caffè che si è trasformato in innumerevoli avventure. Dalle corse notturne per la pizza ai viaggi spontanei nel fine settimana, siamo stati partner nelle risate, nel supporto e in tutte le piccole cose che rendono la vita dolce.\nOra, siamo entusiasti di fare il prossimo grande passo: celebrare il nostro amore con tutti voi!\nNon vediamo l'ora di condividere questo giorno speciale circondati dalle persone che hanno fatto parte del nostro viaggio.",
    where_and_when:
      "Ci sposeremo il 15 giugno, nella bellissima campagna. La cerimonia avrà luogo alle 16:00, seguita da un ricevimento pieno di amore, risate e balli!",
    menu: "Abbiamo curato un menù che riflette i nostri sapori preferiti. Dagli antipasti ai dessert, non vediamo l'ora che tu possa indulgere in questo viaggio culinario con noi!",
    gift: "La tua presenza al nostro matrimonio è il regalo più grande di tutti! Tuttavia, se desideri onorarci con un regalo, abbiamo creato un registro per aiutarti.",
    picture_alt: "Foto degli sposi",
  },
  en: {
    us: "Hi! We're Luca & Giulia. Our story started five years ago with a coffee that turned into countless adventures. From late-night pizza runs to spontaneous weekend trips, we've been partners in laughter, support, and all the little things that make life sweet.\nNow, we're excited to take the next big step—celebrating our love with all of you!\nWe can't wait to share this special day surrounded by the people who've been part of our journey.",
    where_and_when:
      "We're getting married on June 15, in the beautiful countryside. The ceremony will take place at 4 PM, followed by a reception filled with love, laughter, and dancing!",
    menu: "We've curated a menu that reflects our favorite flavors. From appetizers to desserts, we can't wait for you to indulge in this culinary journey with us!",
    gift: "Your presence at our wedding is the greatest gift of all! However, if you wish to honor us with a gift, we've created a registry to help guide you.",
    picture_alt: "Picture of the Couple",
  },
  picture_url: "/couple_picture.jpg",
  picture_credit: "Photo by: Nathan McBride on Unsplash",
};

export const fetchContent = async (): Promise<WeddingContent> => CONTENT;
