import Link from "next/link";

export default function BillNotFound() {
  return (
    <main className="mx-auto flex w-full max-w-md flex-1 flex-col items-center justify-center gap-4 p-6 text-center">
      <p className="text-4xl" aria-hidden>
        🧾
      </p>
      <p className="text-base">Yeh kharcha nahi mila. Shayad delete ho gaya hai.</p>
      <Link
        href="/history"
        className="inline-flex h-12 items-center rounded-xl bg-primary px-5 text-base font-medium text-primary-foreground"
      >
        History dekho
      </Link>
    </main>
  );
}
