// Accounts in the Auth emulator, which only accepts these calls on this computer

const PROJECT = "demo-wedding";
const EMULATOR = "http://127.0.0.1:9099";

const call = async (method: string, path: string, body?: object) => {
  const response = await fetch(`${EMULATOR}/${path}`, {
    method,
    // "owner" is the emulator's stand-in for the Firebase console
    headers: {
      Authorization: "Bearer owner",
      "Content-Type": "application/json",
    },
    body: body && JSON.stringify(body),
  });
  if (!response.ok) throw new Error(await response.text());
};

export const createAccount = (uid: string, email: string, password: string) =>
  call(
    "POST",
    `identitytoolkit.googleapis.com/v1/projects/${PROJECT}/accounts`,
    {
      localId: uid,
      email,
      password,
    },
  );

export const deleteAllAccounts = () =>
  call("DELETE", `emulator/v1/projects/${PROJECT}/accounts`);
