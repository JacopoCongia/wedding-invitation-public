import {
  initializeTestEnvironment,
  type RulesTestEnvironment,
} from "@firebase/rules-unit-testing";
import { deleteApp, initializeApp, type FirebaseApp } from "firebase/app";
import { doc, setDoc, setLogLevel, type Firestore } from "firebase/firestore";
import * as lite from "firebase/firestore/lite";
import {
  afterAll,
  afterEach,
  beforeAll,
  beforeEach,
  expect,
  test,
  vi,
} from "vitest";
import rules from "../firestore.rules?raw";
import { fetchContent } from "../src/utils/firestoreContent";

// How a guest, who has no account, reads the wedding's own text: run against
// the emulator with the real rules

const current = vi.hoisted(() => ({ db: undefined as unknown }));
vi.mock("../src/utils/firebase", () => ({
  get db() {
    return current.db;
  },
}));

const EMPTY = { it: {}, en: {} };

let env: RulesTestEnvironment;
let app: FirebaseApp;

// As the couple does in the Firebase console, where no rule applies
const saveWedding = (data: object) =>
  env.withSecurityRulesDisabled((context) =>
    setDoc(
      doc(context.firestore() as unknown as Firestore, "weddings/ours"),
      data,
    ),
  );

beforeAll(async () => {
  setLogLevel("silent");
  lite.setLogLevel("silent");
  env = await initializeTestEnvironment({
    projectId: "demo-wedding",
    firestore: { rules },
  });
});

afterAll(() => env?.cleanup());

beforeEach(async () => {
  await env.clearFirestore();
  app = initializeApp({ projectId: "demo-wedding" }, "guest");
  const db = lite.getFirestore(app);
  lite.connectFirestoreEmulator(db, "127.0.0.1", 8080);
  current.db = db;
});

afterEach(async () => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
  await deleteApp(app);
});

test("a guest gets the text of the site's wedding", async () => {
  const content = {
    it: { us: "Siamo Anna e Marco.", picture_alt: "Noi al mare" },
    en: { us: "We're Anna and Marco." },
    picture_url: "https://example.com/us.jpg",
    picture_credit: "Zia Carla",
  };
  await saveWedding({ content });
  expect(await fetchContent("ours")).toEqual(content);
  expect(await fetchContent("theirs")).toEqual(EMPTY);
});

test.each<[string, object]>([
  ["no content", {}],
  ["text instead of the content", { content: "Ciao" }],
  ["an empty content", { content: {} }],
])("a wedding with %s has no text", async (_, data) => {
  await saveWedding(data);
  expect(await fetchContent("ours")).toEqual(EMPTY);
});

test("values of the wrong type are left out, and the rest stays", async () => {
  await saveWedding({
    content: {
      it: { us: 12, where_and_when: new Date(), menu: "Pasta", gift: ["Iban"] },
      en: "Hi",
      picture_url: true,
    },
  });
  expect(await fetchContent("ours")).toEqual({ it: { menu: "Pasta" }, en: {} });
});

test("without a connection it fails, so the guest can try again", async () => {
  await saveWedding({ content: { it: { menu: "Pasta" } } });
  vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new TypeError("offline")));
  await expect(fetchContent("ours")).rejects.toThrow();

  vi.unstubAllGlobals(); // the connection is back
  expect(await fetchContent("ours")).toEqual({ it: { menu: "Pasta" }, en: {} });
});

test("a connection that hangs is given up on", async () => {
  vi.stubGlobal("fetch", () => new Promise(() => {}));
  vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
  const loading = expect(fetchContent("ours")).rejects.toThrow("took too long");
  await vi.advanceTimersByTimeAsync(15_000);
  await loading;
});
