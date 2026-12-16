import styles from "./contact-mail.module.css";

export function ContactMail({ address }: { readonly address: string }) {
  return (
    <div className={`${styles.card} graphic-shadow`} data-contact-card>
      <p className={styles.label}>メールでご連絡ください</p>
      <p className={styles.address}>{address}</p>
      <a href={`mailto:${address}`} className="skew-cta graphic-shadow">
        <span>メールを送る</span> <b aria-hidden="true">↗</b>
      </a>
    </div>
  );
}
