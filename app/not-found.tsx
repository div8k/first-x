import Link from "next/link";

export default function NotFound() {
  return (
    <div className="mx-auto max-w-lg py-16">
      <h1 className="font-serif text-4xl">That record is not here</h1>
      <p className="mt-2 text-muted">It may have been deleted with its research.</p>
      <Link className="mt-4 inline-block text-sm text-accent" href="/prospects">Back to prospects</Link>
    </div>
  );
}
