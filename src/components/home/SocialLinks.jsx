// DeWhitt Designs social profiles, shown as an icon row in the homepage footer.
import React from 'react';
import './social.css';

const SOCIALS = [
  {
    name: 'Instagram',
    href: 'https://www.instagram.com/dewhittdesigns',
    icon: (
      <>
        <rect x="2.5" y="2.5" width="19" height="19" rx="5" />
        <circle cx="12" cy="12" r="4.2" />
        <circle cx="17.4" cy="6.6" r="0.6" fill="currentColor" />
      </>
    ),
  },
  {
    name: 'TikTok',
    href: 'https://www.tiktok.com/@dewhittdesigns',
    icon: <path d="M15.5 2.5c.4 2.7 2.1 4.4 4.8 4.7v3.3c-1.8 0-3.4-.6-4.8-1.6v6.6a6.2 6.2 0 1 1-6.2-6.2c.3 0 .6 0 .9.1v3.4a2.9 2.9 0 1 0 2 2.7V2.5z" />,
  },
  {
    name: 'YouTube',
    href: 'https://www.youtube.com/@dewhittdesigns',
    icon: (
      <>
        <path d="M2.5 17a24 24 0 0 1 0-10 2 2 0 0 1 1.4-1.4 49.6 49.6 0 0 1 16.2 0A2 2 0 0 1 21.5 7a24 24 0 0 1 0 10 2 2 0 0 1-1.4 1.4 49.6 49.6 0 0 1-16.2 0A2 2 0 0 1 2.5 17" />
        <path d="m10 15 5-3-5-3z" />
      </>
    ),
  },
  {
    name: 'Facebook',
    href: 'https://www.facebook.com/profile.php?id=61596950375789',
    icon: <path d="M18 2.5h-3a5 5 0 0 0-5 5v3H7v4h3v7h4v-7h3l1-4h-4v-3a1 1 0 0 1 1-1h3z" />,
  },
];

const SocialLinks = () => (
  <ul className="social-links" aria-label="DeWhitt Designs on social media">
    {SOCIALS.map(({ name, href, icon }) => (
      <li key={name}>
        <a href={href} target="_blank" rel="noopener noreferrer" aria-label={`DeWhitt Designs on ${name} (opens in a new tab)`} title={name}>
          <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">
            {icon}
          </svg>
        </a>
      </li>
    ))}
  </ul>
);

export default SocialLinks;
