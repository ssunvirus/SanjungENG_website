export default function EstimateHoneypot() {
  return (
    <input
      name="website"
      type="text"
      tabIndex={-1}
      autoComplete="off"
      aria-hidden="true"
      className="absolute -left-[9999px]"
    />
  );
}
