import { TITEL } from "@/components/titel";

/** Die Marke „Lenguini Situation Rooms“ als Überschrift – auf beiden Ansichten gleich */
export function RoomsHeading({ as: Tag, sub }: { as: "h1" | "h2"; sub?: string }) {
  return (
    <Tag className="max-w-5xl font-medium tracking-[-0.035em] text-[#1C120C]">
      <span className={`block text-[2rem] leading-[1.08] text-[#E0601F] sm:text-5xl lg:text-[3.4rem] ${TITEL}`}>Lenguini Situation Rooms</span>
      {sub && <span className="mt-1.5 block text-xl font-normal leading-[1.2] tracking-[-0.025em] text-[#1C120C]/80 sm:text-[1.7rem]">{sub}</span>}
    </Tag>
  );
}
