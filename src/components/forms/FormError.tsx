export default function FormError({ message }: { message?: string | null }) {
  if (!message) {
    return null;
  }

  return (
    <p
      role="alert"
      className="border border-line bg-gesso px-4 py-3 text-sm text-coral"
    >
      {message}
    </p>
  );
}
