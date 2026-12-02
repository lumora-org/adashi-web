export function FaqRow({ question, answer }: { question: string; answer: string }) {
  return (
    <details className="group px-5 py-4">
      <summary className="flex cursor-pointer list-none items-center justify-between gap-4 font-semibold text-ink marker:hidden">{question}<span className="text-brand-500 transition-transform group-open:rotate-45">+</span></summary>
      <p className="mt-3 text-sm leading-relaxed text-muted">{answer}</p>
    </details>
  );
}
