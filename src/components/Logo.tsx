export function Logo({ className = "" }: { className?: string }) {
  return (
    <span className={`inline-flex items-center ${className}`}>
      <img
        src="/assets/aistudio/despaxar_6aeb643f.png"
        alt="despaXa"
        width={1672}
        height={631}
        className="block h-9 w-auto object-contain mix-blend-multiply dark:hidden md:h-10"
        draggable={false}
      />
      <img
        src="/assets/despaxa-dark.png"
        alt="despaXa"
        width={1672}
        height={631}
        className="hidden h-9 w-auto object-contain dark:block md:h-10"
        draggable={false}
      />
    </span>
  );
}
