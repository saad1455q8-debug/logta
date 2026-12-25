/** Renders the small markup admins can use: "## heading", "- item", and paragraphs. Never raw HTML. */
export function RichText({ text }: { text: string }) {
  return text.split(/\n{2,}|\n(?=## )|(?<=^## .*)\n/m).filter((block) => block.trim()).map((block, index) => {
    if (block.startsWith("## ")) return <h2 key={index} className="mt-8 mb-2 text-xl">{block.slice(3)}</h2>;
    const lines = block.trim().split("\n");
    if (lines.every((line) => line.startsWith("- "))) {
      return <ul key={index} className="list-disc space-y-1.5 ps-5 marker:text-accent">{lines.map((line, i) => <li key={i}>{line.slice(2)}</li>)}</ul>;
    }
    return <p key={index} className="mt-3 whitespace-pre-line">{block}</p>;
  });
}
