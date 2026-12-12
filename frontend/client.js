export async function api(path, method = "GET", body) {
  const token = path !== "/discover" && sessionStorage.getItem("token");
  const response = await fetch(
    (import.meta.env.VITE_API_ORIGIN || "") + "/api" + path,
    {
      method,
      headers: {
        ...(body !== undefined && { "Content-Type": "application/json" }),
        ...(token && { Authorization: "Bearer " + token }),
      },
      body: body === undefined ? undefined : JSON.stringify(body),
    },
  );
  if (response.status === 204) return;
  const result = await response.json();
  if (!response.ok) {
    const detail = result.detail;
    throw new Error(
      Array.isArray(detail)
        ? detail.map((e) => e.loc.at(-1) + " " + e.msg).join(", ")
        : detail,
    );
  }
  return result;
}

const rupees = new Intl.NumberFormat("en-IN", {
  style: "currency",
  currency: "INR",
});
const legacyDollars = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "USD",
});

// Existing API fields use hundredths of the currency (paise for INR).
export function money(amount, currency = "INR") {
  return (currency === "USD" ? legacyDollars : rupees).format(amount / 100);
}
export const when = (time) =>
  new Date(time).toLocaleString(undefined, {
    dateStyle: "medium",
    timeStyle: "short",
  });

export function localInput(time) {
  const date = new Date(time);
  return new Date(date.getTime() - date.getTimezoneOffset() * 60000)
    .toISOString()
    .slice(0, 16);
}
