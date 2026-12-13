import { cn } from "@/lib/cn";

/** Eyebrow + title + optional description, the way every order-screen section is introduced. */
export function SectionHeading({
  eyebrow,
  title,
  description,
  align = "center",
  className,
  id,
}: {
  eyebrow: string;
  title: React.ReactNode;
  description?: React.ReactNode;
  align?: "center" | "left";
  className?: string;
  id?: string;
}) {
  return (
    <div className={cn("max-w-2xl", align === "center" && "mx-auto text-center", className)}>
      <p className="eyebrow">{eyebrow}</p>
      <h2
        id={id}
        className="mt-3 text-3xl font-black tracking-[-0.03em] text-balance text-ink md:text-[40px] md:leading-[1.1]"
      >
        {title}
      </h2>
      {description && <p className="mt-4 text-base leading-7 text-pretty text-muted md:text-lg">{description}</p>}
    </div>
  );
}
