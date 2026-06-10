export const pageEnterSx = {
  '@keyframes sakuraFadeUp': {
    from: {
      opacity: 0,
      transform: 'translateY(6px)'
    },
    to: {
      opacity: 1,
      transform: 'translateY(0)'
    }
  },
  animation: 'sakuraFadeUp 180ms ease-out both',
  '@media (prefers-reduced-motion: reduce)': {
    animation: 'none'
  }
};

export const interactiveCardSx = {
  transition: 'background-color 140ms ease-out, border-color 140ms ease-out, box-shadow 140ms ease-out, transform 140ms ease-out',
  '&:hover': {
    transform: 'translateY(-2px)',
    boxShadow: 2
  },
  '&:focus-visible': {
    outline: '2px solid',
    outlineColor: 'primary.main',
    outlineOffset: 2
  },
  '@media (prefers-reduced-motion: reduce)': {
    transition: 'none',
    '&:hover': {
      transform: 'none'
    }
  }
};

export const listItemMotionSx = {
  transition: 'background-color 140ms ease-out, border-color 140ms ease-out, box-shadow 140ms ease-out, opacity 140ms ease-out, transform 140ms ease-out',
  '&:hover': {
    transform: 'translateX(2px)'
  },
  '@media (prefers-reduced-motion: reduce)': {
    transition: 'none',
    '&:hover': {
      transform: 'none'
    }
  }
};

export const imageRevealSx = {
  '@keyframes sakuraImageIn': {
    from: {
      opacity: 0
    },
    to: {
      opacity: 1
    }
  },
  animation: 'sakuraImageIn 160ms ease-out both',
  '@media (prefers-reduced-motion: reduce)': {
    animation: 'none'
  }
};
