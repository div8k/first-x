export function productQuery(input: { companyName: string; website: string; productName: string }) {
  const site = input.website.replace(/^https?:\/\//, "").replace(/\/$/, "");
  return [input.companyName, input.productName, site, "customers product"].filter(Boolean).join(" ");
}

export function accountQuery(input: { name: string; website: string; location: string }) {
  return [input.name, input.location, input.website, "company"].filter(Boolean).join(" ");
}

export function discoverQuery(input: { industry: string; geography: string; companySize: string; characteristics: string }) {
  return [input.companySize, input.industry, "companies", input.geography, input.characteristics].filter(Boolean).join(" ");
}

export function decisionMakerQueries(company: string, titles: string[]) {
  const unique = [...new Set(titles.map((title) => title.trim()).filter(Boolean))].slice(0, 2);
  const queries = unique.map((title) => `${company} ${title}`);
  queries.push(`${company} leadership team`);
  return queries.slice(0, 3);
}

export function interestQueries(name: string, company: string) {
  return [
    `${name} ${company} interview`,
    `${name} ${company} podcast`,
    `${name} ${company} marathon OR running OR hockey OR coffee`,
    `"${name}" ${company} interview OR podcast OR conference`,
  ].slice(0, 4);
}

export function sourcingQuery(input: { concept: string; country: string; budget: number; currency: string; customization: string }) {
  return [input.concept, input.country, input.customization, `under ${input.budget} ${input.currency}`, "buy"].filter(Boolean).join(" ");
}

export function searchLink(query: string) {
  return `https://www.google.com/search?q=${encodeURIComponent(query)}`;
}
