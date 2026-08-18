const baseUrl = (process.env.BASE_URL || "http://127.0.0.1:3000").replace(/\/$/, "");
const routes = ["/", "/catalog", "/api/trpc/catalog.categories?input=%7B%22json%22%3Anull%7D"];
for (const route of routes) {
  const response = await fetch(`${baseUrl}${route}`, { redirect: "manual" });
  if (response.status >= 500) throw new Error(`Release check failed for ${route}: ${response.status}`);
  console.info(`${response.status} ${route}`);
}
console.info("Release verification completed without server errors.");
