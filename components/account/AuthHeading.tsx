/** Kicker + title + intro at the top of each account page. */
export function AuthHeading({
  kicker,
  title,
  intro,
}: {
  kicker: string;
  title: React.ReactNode;
  intro?: React.ReactNode;
}) {
  return (
    <>
      <p className="label text-terracotta">{kicker}</p>
      <h1 className="display mt-3 text-5xl leading-none">{title}</h1>
      {intro && <p className="mt-4 text-sm text-muted">{intro}</p>}
    </>
  );
}
