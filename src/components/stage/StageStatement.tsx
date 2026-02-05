type StageStatementProps = {
  eyebrow?: string;
  title: string;
  subtitle?: string;
  titleClassName?: string;
  secondarySubtitleClassName?: string;
};

export function StageStatement({
  eyebrow,
  title,
  subtitle,
  titleClassName,
  secondarySubtitleClassName,
}: StageStatementProps) {
  const subtitleLines =
    typeof subtitle === "string"
      ? subtitle
          .split("\n")
          .map((line) => line.trim())
          .filter((line) => line.length > 0)
      : [];
  const hasMultiLineSubtitle = subtitleLines.length > 1;

  return (
    <>
      {eyebrow ? <p className="meta mb-3 whitespace-pre-line">{eyebrow}</p> : null}
      <h1
        className={`headline whitespace-pre-line text-4xl leading-tight sm:text-5xl ${titleClassName ?? ""}`}
      >
        {title}
      </h1>
      {subtitle ? (
        hasMultiLineSubtitle ? (
          <p className="instruction mt-5 max-w-2xl">
            <span className="block opacity-90">{subtitleLines[0]}</span>
            {subtitleLines.slice(1).map((line, index) => (
              <span
                key={`${line}-${index}`}
                className={`mt-1 block opacity-70 ${secondarySubtitleClassName ?? ""}`}
              >
                {line}
              </span>
            ))}
          </p>
        ) : (
          <p className="instruction mt-5 max-w-2xl whitespace-pre-line">{subtitle}</p>
        )
      ) : null}
    </>
  );
}
