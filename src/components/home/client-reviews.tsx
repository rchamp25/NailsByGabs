/**
 * Client reviews. These are PLACEHOLDERS until Gabs collects real quotes:
 * replace each entry's quote and byline (keep the list at 3, 5 or 6 so the
 * grid stays balanced; 5 lays out as 3 + 2).
 */
const REVIEWS: { quote: string; by: string }[] = [
  { quote: "[Client review — to collect]", by: "[First name], [set name]" },
  { quote: "[Client review — to collect]", by: "[First name], [set name]" },
  { quote: "[Client review — to collect]", by: "[First name], [set name]" },
  { quote: "[Client review — to collect]", by: "[First name], [set name]" },
  { quote: "[Client review — to collect]", by: "[First name], [set name]" },
];

/** Home hides the reviews band until every placeholder has a real quote. */
export const HAS_REAL_REVIEWS = REVIEWS.every((review) => !review.quote.startsWith("["));

export function ClientReviews() {
  return (
    <div className="home-reviews-grid" data-reveal-children>
      {REVIEWS.map((review, index) => (
        <figure key={index} className="home-review">
          <span className="home-review-mark" aria-hidden="true">
            &ldquo;
          </span>
          <blockquote className="home-review-quote">{review.quote}</blockquote>
          <figcaption className="home-review-by">&mdash; {review.by}</figcaption>
        </figure>
      ))}
    </div>
  );
}
