import { useParams } from 'react-router'
import Page from '../../components/Page'
import ResetPasswordForm from '../../components/ResetPasswordForm'
import './resetPassword.scss'

export default function ResetPassword() {
  const { token = '' } = useParams()
  return (
    <Page title="Reset password" className="reset-password__wrapper">
      <div className="reset-password__content">
        <ResetPasswordForm token={token} />
      </div>
    </Page>
  )
}
