import { FontAwesomeIcon } from '@fortawesome/react-fontawesome'
import { faFacebook, faInstagram, faLinkedinIn } from '@fortawesome/free-brands-svg-icons'
import './footer.scss'

const Footer = () => (
  <footer className="footer">
    <div className="container footer__inner">
      <p className="footer__intro">FINLAND</p>
      <p className="footer__intro">
        © {new Date().getFullYear()} <strong>AMOUR</strong>{' '}
        <small>All rights reserved</small>
      </p>
      <ul className="footer__menu">
        <li>
          <FontAwesomeIcon icon={faInstagram} aria-hidden="true" />
        </li>
        <li>
          <FontAwesomeIcon icon={faFacebook} aria-hidden="true" />
        </li>
        <li>
          <FontAwesomeIcon icon={faLinkedinIn} aria-hidden="true" />
        </li>
      </ul>
    </div>
  </footer>
)

export default Footer
