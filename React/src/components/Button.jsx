export default function Button({ variant = 'primary', size = 'md', type = 'button', disabled, onClick, children }) {
  const classNames = ['button', `button--${variant}`, size !== 'md' && `button--${size}`]
    .filter(Boolean)
    .join(' ')
  return (
    <button
      type={type}
      className={classNames}
      disabled={disabled}
      onClick={onClick}
    >
      {children}
    </button>
  )
}
