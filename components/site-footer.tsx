import styles from './site-footer.module.css';

export default function SiteFooter() {
  return (
    <footer className={styles.footer}>
      <small>
        © {new Date().getFullYear()} Collect Again. All rights reserved.
      </small>
    </footer>
  );
}
