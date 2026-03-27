import styles from './Header.module.css';

export default function Header() {
  return (
    <header className={styles.header}>
      <div className={styles.header__brand}>
        <div className={styles.header__icon} aria-hidden="true">
          {/* Musical note SVG */}
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" aria-hidden="true">
            <path
              d="M9 18V5l12-2v13"
              stroke="white"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            <circle cx="6" cy="18" r="3" stroke="white" strokeWidth="2" />
            <circle cx="18" cy="16" r="3" stroke="white" strokeWidth="2" />
          </svg>
        </div>
        <div>
          <div className={styles.header__title}>MashupAI</div>
          <div className={styles.header__subtitle}>AI-Powered Audio Mashup Studio</div>
        </div>
      </div>

      <div className={styles.header__right}>
        <div className={styles.header__badge}>Studio Online</div>
      </div>
    </header>
  );
}
