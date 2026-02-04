type StageStatementProps = {
  eyebrow?: string;
  title: string;
  subtitle?: string;
};

export function StageStatement({ eyebrow, title, subtitle }: StageStatementProps) {
  return (
    <>
      {eyebrow ? <p className="meta mb-3">{eyebrow}</p> : null}
      <h1 className="headline text-4xl sm:text-5xl">{title}</h1>
      {subtitle ? <p className="instruction mt-5 max-w-2xl">{subtitle}</p> : null}
    </>
  );
}
