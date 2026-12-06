/**
 * An email address that wraps before the "@" on narrow screens instead of
 * splitting a word in half.
 */
export default function EmailText({ email }: { email: string }) {
  const at = email.indexOf("@");
  if (at < 1) return <>{email}</>;
  return (
    <>
      {email.slice(0, at)}
      <wbr />
      {email.slice(at)}
    </>
  );
}
