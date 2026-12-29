"use client";
export default function ErrorPage() {
  return (
    <div role="alert">
      <p>The dashboard could not load its data.</p>
      <button onClick={() => window.location.reload()}>Try again</button>
    </div>
  );
}
