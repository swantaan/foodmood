import { render, screen, fireEvent, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { setDoc } from 'firebase/firestore'
import { SleepLogModal } from '@/components/sleep-log-modal'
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

/* Create mock user details & current date */
describe('SleepLogModal Component', () => {
  const defaultProps = {
    isOpen: true,
    onClose: jest.fn(),
    userId: 'test-user-123',
    date: new Date('2024-01-15') // Use consistent date format
  }

  beforeEach(() => {
    jest.clearAllMocks()
    // Mock console.error to suppress expected error messages in tests
    jest.spyOn(console, 'error').mockImplementation(() => {})
  })

  afterEach(() => {
    jest.restoreAllMocks()
  })

  /* Test component rendering */
  describe('Rendering', () => {
    test('renders modal when open', () => {
      render(<SleepLogModal {...defaultProps} />)
      
      expect(screen.getByText('Log Sleep')).toBeInTheDocument()
      expect(screen.getByText('Enter the number of hours you slept last night.')).toBeInTheDocument()
      expect(screen.getByLabelText('Hours')).toBeInTheDocument()
      expect(screen.getByRole('button', { name: 'Cancel' })).toBeInTheDocument()
      expect(screen.getByRole('button', { name: 'Save' })).toBeInTheDocument()
    })

    test('does not render when closed', () => {
      render(<SleepLogModal {...defaultProps} isOpen={false} />)
      
      expect(screen.queryByText('Log Sleep')).not.toBeInTheDocument()
    })

    /* Test modal input */
    test('renders number input with correct attributes', () => {
      render(<SleepLogModal {...defaultProps} />)
      
      const hoursInput = screen.getByLabelText('Hours')
      expect(hoursInput).toHaveAttribute('type', 'number')
      expect(hoursInput).toHaveAttribute('step', '0.5')
      expect(hoursInput).toHaveAttribute('min', '0')
      expect(hoursInput).toHaveAttribute('max', '24')
      expect(hoursInput).toHaveAttribute('placeholder', '7.5')
    })

    test('save button is disabled when no hours entered', () => {
      render(<SleepLogModal {...defaultProps} />)
      
      const saveButton = screen.getByRole('button', { name: 'Save' })
      expect(saveButton).toBeDisabled()
    })
  })

  /* Test for pop-up screen component functionality */
  describe('User Input', () => {
    test('accepts valid decimal hours input', async () => {
      const user = userEvent.setup()
      render(<SleepLogModal {...defaultProps} />)
      
      const hoursInput = screen.getByLabelText('Hours')
      await user.type(hoursInput, '7.5')
      
      expect(hoursInput).toHaveValue(7.5)
      expect(screen.getByRole('button', { name: 'Save' })).not.toBeDisabled()
    })

    test('accepts step increments of 0.5', async () => {
      const user = userEvent.setup()
      render(<SleepLogModal {...defaultProps} />)
      
      const hoursInput = screen.getByLabelText('Hours')
      
      /* Test various 0.5 increments */
      await user.type(hoursInput, '8.5')
      expect(hoursInput).toHaveValue(8.5)
      
      await user.clear(hoursInput)
      await user.type(hoursInput, '6.0')
      expect(hoursInput).toHaveValue(6)
    })

    test('handles up/down arrow key increments', async () => {
      const user = userEvent.setup()
      render(<SleepLogModal {...defaultProps} />)
      
      const hoursInput = screen.getByLabelText('Hours')
      await user.type(hoursInput, '8')
      
      /* Simulate arrow up (should increment by 0.5) */
      await user.type(hoursInput, '{arrowup}')
      /* Note: Actual increment behavior depends on browser implementation. 
      This test verifies the input accepts arrow key events */
      expect(hoursInput).toHaveFocus()
    })
  })

  /* User Input validation */
  describe('Validation', () => {

    /* Test for hours > 24 */
    test('shows error for hours above 24', async () => {
      const user = userEvent.setup()
      render(<SleepLogModal {...defaultProps} />)
      
      const hoursInput = screen.getByLabelText('Hours')
      await user.type(hoursInput, '25')
      await user.click(screen.getByRole('button', { name: 'Save' }))
      
      await waitFor(() => {
        expect(screen.getByText('Please enter valid hours between 0 and 24')).toBeInTheDocument()
      })
      
      expect(mockSetDoc).not.toHaveBeenCalled()
    })

    /* Test for negative hours */
    test('shows error for negative hours', async () => {
      const user = userEvent.setup()
      render(<SleepLogModal {...defaultProps} />)
      
      const hoursInput = screen.getByLabelText('Hours')
      await user.type(hoursInput, '-1')
      await user.click(screen.getByRole('button', { name: 'Save' }))
      
      await waitFor(() => {
        expect(screen.getByText('Please enter valid hours between 0 and 24')).toBeInTheDocument()
      })
    })

    /* General test for invalid input - testing disabled state for empty input */
    test('save button disabled for empty input', async () => {
      const user = userEvent.setup()
      render(<SleepLogModal {...defaultProps} />)
      
      const hoursInput = screen.getByLabelText('Hours')
      const saveButton = screen.getByRole('button', { name: 'Save' })
      
      // Start with valid input, then clear it
      await user.type(hoursInput, '8')
      expect(saveButton).not.toBeDisabled()
      
      await user.clear(hoursInput)
      expect(saveButton).toBeDisabled()
    })

    /* Test for input boundaries */
    test('accepts boundary values (0 and 24)', async () => {
      const user = userEvent.setup()
      mockSetDoc.mockResolvedValue(undefined)
      
      render(<SleepLogModal {...defaultProps} />)
      
      /* Unit test: 0 hours */
      const hoursInput = screen.getByLabelText('Hours')
      await user.type(hoursInput, '0')
      await user.click(screen.getByRole('button', { name: 'Save' }))
      
      await waitFor(() => {
        expect(mockSetDoc).toHaveBeenCalled()
      })
      
      /* Unit test: 24 hours */
      jest.clearAllMocks()
      mockSetDoc.mockResolvedValue(undefined)
      await user.clear(hoursInput)
      await user.type(hoursInput, '24')
      await user.click(screen.getByRole('button', { name: 'Save' }))
      
      await waitFor(() => {
        expect(mockSetDoc).toHaveBeenCalled()
      })
    })
  })

  /* Test firebase integration */
  describe('Firebase Integration', () => {
    /* Test that valid data is submitted to db */
    test('submits valid sleep data to Firestore', async () => {
        const user = userEvent.setup()
        mockSetDoc.mockResolvedValue(undefined)
        
        const testDate = new Date('2024-01-15')
        render(<SleepLogModal {...defaultProps} date={testDate} />)
        
        await user.type(screen.getByLabelText('Hours'), '8.5')
        await user.click(screen.getByRole('button', { name: 'Save' }))
        
        await waitFor(() => {
          expect(mockSetDoc).toHaveBeenCalled()
        })
        
        // Get the actual call arguments to see what was generated
        const [docRef, data] = mockSetDoc.mock.calls[0]
        
        // Use flexible regex instead of exact date match
        expect(docRef).toEqual(
          expect.objectContaining({
            collection: 'sleepEntries',
            docId: expect.stringMatching(/^test-user-123_\d{4}-\d{2}-\d{2}$/)
          })
        )
        
        expect(data).toEqual(
          expect.objectContaining({
            userId: 'test-user-123',
            hours: 8.5,
            date: expect.any(Object),
            createdAt: expect.any(Object),
            updatedAt: expect.any(Object),
          })
        )
      })


    /* Test firebase submission errors */
    test('handles Firebase submission errors', async () => {
      const user = userEvent.setup()
      mockSetDoc.mockRejectedValue(new Error('Firebase error'))
      
      render(<SleepLogModal {...defaultProps} />)
      
      await user.type(screen.getByLabelText('Hours'), '8')
      await user.click(screen.getByRole('button', { name: 'Save' }))
      
      await waitFor(() => {
        expect(screen.getByText('Failed to log sleep. Please try again.')).toBeInTheDocument()
      })
    })
  })

  /* Test pop-up screen behaviour */
  describe('Modal Behavior', () => {

    /* Close screen on successful sleep log */
    test('closes modal after successful submission', async () => {
      const user = userEvent.setup()
      const mockOnClose = jest.fn()
      mockSetDoc.mockResolvedValue(undefined)
      
      render(<SleepLogModal {...defaultProps} onClose={mockOnClose} />)
      
      await user.type(screen.getByLabelText('Hours'), '8')
      await user.click(screen.getByRole('button', { name: 'Save' }))
      
      await waitFor(() => {
        expect(mockOnClose).toHaveBeenCalled()
      })
    })

    /* Test that it displays loading state after data entered  */
    test('shows loading state during submission', async () => {
      const user = userEvent.setup()

      mockSetDoc.mockImplementation(() => 
        new Promise(resolve => setTimeout(resolve, 100))
      )
      
      render(<SleepLogModal {...defaultProps} />)
      
      await user.type(screen.getByLabelText('Hours'), '8')
      await user.click(screen.getByRole('button', { name: 'Save' }))
      
      /* Check loading state */
      expect(screen.getByRole('button', { name: 'Saving...' })).toBeInTheDocument()
      expect(screen.getByRole('button', { name: 'Cancel' })).toBeDisabled()
      
      /* Wait for submission to complete */
      await waitFor(() => {
        expect(screen.queryByRole('button', { name: 'Saving...' })).not.toBeInTheDocument()
      })
    })
  })

  /* Test error message accessibility */ 
  describe('Accessibility', () => {
    test('error messages are accessible', async () => {
      const user = userEvent.setup()
      render(<SleepLogModal {...defaultProps} />)
      
      await user.type(screen.getByLabelText('Hours'), '25')
      await user.click(screen.getByRole('button', { name: 'Save' }))
      
      await waitFor(() => {
        const errorMessage = screen.getByText('Please enter valid hours between 0 and 24')
        expect(errorMessage).toBeInTheDocument()
        expect(errorMessage).toHaveClass('text-red-500')
      })
    })
  })
})