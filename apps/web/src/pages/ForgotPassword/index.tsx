import Page from '../../components/Page'
import ForgotPasswordForm from '../../components/ForgotPasswordForm'
import './forgotPassword.scss'

export default function ForgotPassword() {
  return (
    <Page title="Forgot password" className="forgot-password__wrapper">
      <div className="forgot-password__content">
        <ForgotPasswordForm />
      </div>
    </Page>
  )
}
