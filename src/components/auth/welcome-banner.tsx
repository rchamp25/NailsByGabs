type WelcomeBannerProps = {
  show: boolean;
};

export function WelcomeBanner({ show }: WelcomeBannerProps) {
  if (!show) return null;

  return (
    <div className="book-note" role="status">
      Welcome to NailsByGabs! You&apos;re signed in and can book open
      appointment slots below.
    </div>
  );
}
