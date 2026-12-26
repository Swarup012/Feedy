import ReactMarkdown from "react-markdown";

interface ChangelogContentProps {
  content: string;
  imageClassName?: string;
}

// Older entries can contain HTML line-break tags. Keep stored Markdown untouched.
export function ChangelogContent({ content, imageClassName }: ChangelogContentProps) {
  const markdown = content.replace(/(?:<br\s*\/?>|&lt;br\s*\/?&gt;)\s*/gi, "\n\n");

  return (
    <ReactMarkdown
      components={{
        img: ({ node, ...props }) => (
          <img {...props} className={imageClassName} style={{ maxWidth: "100%" }} />
        ),
      }}
    >
      {markdown}
    </ReactMarkdown>
  );
}
