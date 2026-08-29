import { render, screen, fireEvent, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { setDoc } from 'firebase/firestore'
import { MoodLogModal } from '@/components/mood-log-modal'
import '@testing-library/jest-dom'

/* Create mock firestore */
jest.mock('firebase/firestore', () => ({
  setDoc: jest.fn(),
  doc: jest.fn((db, collection, docId) => ({ collection, docId })),
  Timestamp: {
    fromDate: jest.fn((date) => ({ toDate: () => date })),
    now: jest.fn(() => ({ toDate: () => new Date() }))
  }
}))

/* Create mock Firebase db */
jest.mock('/src/app/lib/firebase', () => ({
  db: {}
}))

const mockSetDoc = setDoc as jest.MockedFunction<typeof setDoc>

describe('MoodLogModal Component', () => {
  const defaultProps = {
    isOpen: true,
    onClose: jest.fn(),
    userId: 'test-user-123',
    date: new Date('2024-01-15')
  }

  beforeEach(() => {
    jest.clearAllMocks()
    jest.spyOn(console, 'error').mockImplementation(() => {})
  })

  afterEach(() => {
    jest.restoreAllMocks()
  })

  /* Test component rendering */
  describe('Rendering', () => {
    test('renders modal when open', () => {
      render(<MoodLogModal {...defaultProps} />)
      
      expect(screen.getByText('Log Mood')).toBeInTheDocument()
      expect(screen.getByText('How are you feeling today? Rate your mood from 1 to 10.')).toBeInTheDocument()
      expect(screen.getByRole('slider')).toBeInTheDocument()
      expect(screen.getByRole('button', { name: 'Cancel' })).toBeInTheDocument()
      expect(screen.getByRole('button', { name: 'Save' })).toBeInTheDocument()
    })

    test('does not render when closed', () => {
      render(<MoodLogModal {...defaultProps} isOpen={false} />)
      
      expect(screen.queryByText('Log Mood')).not.toBeInTheDocument()
    })

    test('renders slider with correct attributes', () => {
      render(<MoodLogModal {...defaultProps} />)
      
      const slider = screen.getByRole('slider')
      expect(slider).toBeInTheDocument()
      expect(slider).toHaveAttribute('aria-valuemin', '1')
      expect(slider).toHaveAttribute('aria-valuemax', '10')
    })

    test('displays default mood score and elements', () => {
      render(<MoodLogModal {...defaultProps} />)
      
      /* Starts at 5 by default */
      expect(screen.getByText('5/10')).toBeInTheDocument()
      expect(screen.getByText('Neutral')).toBeInTheDocument()
      expect(screen.getByTestId('mood-icon-meh')).toBeInTheDocument()
      expect(screen.getByText('Mood Score')).toBeInTheDocument()
    })

    test('save button is enabled by default', () => {
      render(<MoodLogModal {...defaultProps} />)
      
      const saveButton = screen.getByRole('button', { name: 'Save' })
      expect(saveButton).not.toBeDisabled()
    })
  })

  /* Test slider interactions */
  describe('Slider Interactions', () => {
    test('updates mood display when slider value changes',  async () => {
      render(<MoodLogModal {...defaultProps} />)
      
      const slider = screen.getByRole('slider')  
      const user = userEvent.setup()
      slider.focus()
      await user.keyboard('{ArrowRight}{ArrowRight}{ArrowRight}')
      
      expect(screen.getByText('8/10')).toBeInTheDocument()
      expect(screen.getByText('Good')).toBeInTheDocument()
      expect(screen.getByTestId('mood-icon-smile')).toBeInTheDocument()
    })

    test('handles boundary values correctly', async () => {
        const user = userEvent.setup()
        render(<MoodLogModal {...defaultProps} />)
        
        const slider = screen.getByRole('slider')
        slider.focus()
        
       /* Test min and max bounds */
        await user.keyboard('{Home}') 
        expect(screen.getByText('1/10')).toBeInTheDocument()
        expect(screen.getByText('Very Bad')).toBeInTheDocument()
        expect(screen.getByTestId('mood-icon-frown')).toBeInTheDocument()
        
        
        await user.keyboard('{End}') 
        expect(screen.getByText('10/10')).toBeInTheDocument()
        expect(screen.getByText('Excellent')).toBeInTheDocument()
        expect(screen.getByTestId('mood-icon-smile-plus')).toBeInTheDocument()
      })

      test('displays correct mood labels and icons for key ranges', async () => { 
        const user = userEvent.setup()
        render(<MoodLogModal {...defaultProps} />)
        
        const slider = screen.getByRole('slider')
        slider.focus()
        
        /* Slider bounds */
        await user.keyboard('{Home}')
        expect(screen.getByText('1/10')).toBeInTheDocument()
        expect(screen.getByText('Very Bad')).toBeInTheDocument()
        expect(screen.getByTestId('mood-icon-frown')).toBeInTheDocument()
        
        
        await user.keyboard('{ArrowRight}{ArrowRight}{ArrowRight}')
        expect(screen.getByText('4/10')).toBeInTheDocument()
        expect(screen.getByText('Bad')).toBeInTheDocument()
        expect(screen.getByTestId('mood-icon-frown')).toBeInTheDocument()
        
        
        await user.keyboard('{End}')
        expect(screen.getByText('10/10')).toBeInTheDocument()
        expect(screen.getByText('Excellent')).toBeInTheDocument()
        expect(screen.getByTestId('mood-icon-smile-plus')).toBeInTheDocument()
      })
  })

  /* Test Firebase integration */
  describe('Firebase Integration', () => {

    test('submits valid mood data to Firestore', async () => {
      const user = userEvent.setup()
      mockSetDoc.mockResolvedValue(undefined)
      
      render(<MoodLogModal {...defaultProps} />)
      
      /* Set mood to 7 for testing */
      const slider = screen.getByRole('slider')
      slider.focus()
      await user.keyboard('{ArrowRight}{ArrowRight}')
      
      await user.click(screen.getByRole('button', { name: 'Save' }))
      
      await waitFor(() => {
        expect(mockSetDoc).toHaveBeenCalled()
      })
      
      const [docRef, data] = mockSetDoc.mock.calls[0]
      
      expect(docRef).toEqual(
        expect.objectContaining({
          collection: 'moodEntries',
          docId: expect.stringMatching(/^test-user-123_\d{4}-\d{2}-\d{2}$/)
        })
      )
      
      expect(data).toEqual(
        expect.objectContaining({
          userId: 'test-user-123',
          score: 7,
          date: expect.any(Object),
          createdAt: expect.any(Object),
          updatedAt: expect.any(Object),
        })
      )
    })

    test('handles Firebase submission errors', async () => {
      const user = userEvent.setup()
      mockSetDoc.mockRejectedValue(new Error('Firebase error'))
      
      render(<MoodLogModal {...defaultProps} />)
      
      await user.click(screen.getByRole('button', { name: 'Save' }))
      
      await waitFor(() => {
        expect(screen.getByText('Failed to log mood. Please try again.')).toBeInTheDocument()
      })
    })
  })

  /* Test modal behavior */
  describe('Modal Behavior', () => {
    test('closes modal after successful submission', async () => {
      const user = userEvent.setup()
      const mockOnClose = jest.fn()
      mockSetDoc.mockResolvedValue(undefined)
      
      render(<MoodLogModal {...defaultProps} onClose={mockOnClose} />)
      
      await user.click(screen.getByRole('button', { name: 'Save' }))
      
      await waitFor(() => {
        expect(mockOnClose).toHaveBeenCalled()
      })
    })

    test('closes modal when cancel is clicked', async () => {
      const user = userEvent.setup()
      const mockOnClose = jest.fn()
      
      render(<MoodLogModal {...defaultProps} onClose={mockOnClose} />)
      
      await user.click(screen.getByRole('button', { name: 'Cancel' }))
      
      expect(mockOnClose).toHaveBeenCalled()
    })

    test('shows loading state during submission', async () => {
      const user = userEvent.setup()
      mockSetDoc.mockImplementation(() => 
        new Promise(resolve => setTimeout(resolve, 100))
      )
      
      render(<MoodLogModal {...defaultProps} />)
      
      await user.click(screen.getByRole('button', { name: 'Save' }))
        
      /* Saving state check */
      expect(screen.getByRole('button', { name: 'Saving...' })).toBeInTheDocument()
      expect(screen.getByRole('button', { name: 'Cancel' })).toBeDisabled()
      
      await waitFor(() => {
        expect(screen.queryByRole('button', { name: 'Saving...' })).not.toBeInTheDocument()
      })
    })
  })

  /* Test accessibility */
  describe('Accessibility', () => {

    test('error messages are accessible', async () => {
      const user = userEvent.setup()
      mockSetDoc.mockRejectedValue(new Error('Firebase error'))
      
      render(<MoodLogModal {...defaultProps} />)
      
      await user.click(screen.getByRole('button', { name: 'Save' }))
      
      await waitFor(() => {
        const errorMessage = screen.getByText('Failed to log mood. Please try again.')
        expect(errorMessage).toBeInTheDocument()
        expect(errorMessage).toHaveClass('text-red-500')
      })
    })

  })

  /* Test edge cases */
  describe('Edge Cases', () => {
    test('handles error state correctly', async () => {
      const user = userEvent.setup()
      mockSetDoc.mockRejectedValue(new Error('Network error'))
      
      render(<MoodLogModal {...defaultProps} />)
      
      await user.click(screen.getByRole('button', { name: 'Save' }))
      
      await waitFor(() => {
        expect(screen.getByText('Failed to log mood. Please try again.')).toBeInTheDocument()
      })
      
      mockSetDoc.mockResolvedValue(undefined)
      await user.click(screen.getByRole('button', { name: 'Save' }))
      
      await waitFor(() => {
        expect(screen.queryByText('Failed to log mood. Please try again.')).not.toBeInTheDocument()
      })
    })
  })
})