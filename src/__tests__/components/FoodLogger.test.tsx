import { render, screen, fireEvent, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { addDoc, onSnapshot } from 'firebase/firestore'
import { useRouter } from 'next/navigation'
import { useAuthState } from 'react-firebase-hooks/auth'
import FoodPage from '../../app/home/food/page'
import '@testing-library/jest-dom'

/* Mock Next.js router */
jest.mock('next/navigation', () => ({
  useRouter: jest.fn(),
}))

/* Mock Firebase auth hook */
jest.mock('react-firebase-hooks/auth', () => ({
  useAuthState: jest.fn(),
}))

/* Create mock firestore */
jest.mock('firebase/firestore', () => ({
  addDoc: jest.fn(),
  doc: jest.fn((db, collection, docId) => ({ collection, docId })),
  collection: jest.fn(),
  query: jest.fn(),
  where: jest.fn(),
  orderBy: jest.fn(),
  onSnapshot: jest.fn(),
  Timestamp: {
    fromDate: jest.fn((date) => ({ toDate: () => date })),
    now: jest.fn(() => ({ toDate: () => new Date() }))
  }
}))
  
/* Create mock Firebase db */
jest.mock('/src/app/lib/firebase', () => ({
  auth: {},
  db: {}
}))

/* Mock global fetch for USDA API */
global.fetch = jest.fn()

const mockRouter = {
  push: jest.fn(),
  back: jest.fn(),
  forward: jest.fn(),
  refresh: jest.fn(),
  replace: jest.fn(),
  prefetch: jest.fn(),
}

const mockUseRouter = useRouter as jest.MockedFunction<typeof useRouter>
const mockUseAuthState = useAuthState as jest.MockedFunction<typeof useAuthState>
const mockAddDoc = addDoc as jest.MockedFunction<typeof addDoc>
const mockOnSnapshot = onSnapshot as jest.MockedFunction<typeof onSnapshot>
const mockFetch = global.fetch as jest.MockedFunction<typeof fetch>

describe('FoodPage Component', () => {
  /* Mock user details */
  const mockUser = {
    uid: 'test-user-123',
    email: 'test@example.com'
  } as any

  beforeEach(() => {
    jest.clearAllMocks()
    jest.spyOn(console, 'error').mockImplementation(() => {})
    
    
    mockUseRouter.mockReturnValue(mockRouter)
    mockUseAuthState.mockReturnValue([mockUser, false, undefined]) 
    mockOnSnapshot.mockReturnValue(jest.fn())
  })

  afterEach(() => {
    jest.restoreAllMocks()
  })

  /* Test component rendering */
  describe('Rendering', () => {

    test('renders main page elements', () => 
    {
      render(<FoodPage />)
      expect(screen.getByText('Food Tracking')).toBeInTheDocument()
      expect(screen.getByRole('button', { name: 'Log Food' })).toBeInTheDocument()
      expect(screen.getByText('← Back to Dashboard')).toBeInTheDocument()
      expect(screen.getByText('Todays Entries')).toBeInTheDocument()
      expect(screen.getByText('Total Entries')).toBeInTheDocument()
      expect(screen.getByText('Unique Foods')).toBeInTheDocument()
    })

    test('displays stats cards with initial values', () => {
      render(<FoodPage />)
      
      /* Expect zero elements initially */
      const zeroElements = screen.getAllByText('0')
      expect(zeroElements.length).toBeGreaterThanOrEqual(3)
    })

    test('shows empty state messages', () => {
      render(<FoodPage />)
      
      expect(screen.getByText('No entries today.')).toBeInTheDocument()
      expect(screen.getByText('No food entries found for this time period.')).toBeInTheDocument()
    })

    test('renders food history section', () => {
      render(<FoodPage />)
      
      expect(screen.getByText('Food History')).toBeInTheDocument()
      expect(screen.getByText("Today's Macros")).toBeInTheDocument()
    })
  })

  /* Test modal functionality */
  describe('Food Log Modal', () => {

    test('modal contains required form elements', async () => {
      const user = userEvent.setup()
      render(<FoodPage />)
      
      await user.click(screen.getByRole('button', { name: 'Log Food' }))
      
      expect(screen.getByLabelText('What did you eat?')).toBeInTheDocument()
      expect(screen.getByLabelText('Amount (grams)')).toBeInTheDocument()
      expect(screen.getByRole('button', { name: 'Search' })).toBeInTheDocument()
      expect(screen.getByRole('button', { name: 'Cancel' })).toBeInTheDocument()
    })

    test('modal displays default amount value', async () => {
      const user = userEvent.setup()
      render(<FoodPage />)
      
      await user.click(screen.getByRole('button', { name: 'Log Food' }))
      
      const amountInput = screen.getByLabelText('Amount (grams)')
      expect(amountInput).toHaveValue(100)
    })

    test('submit button is disabled when no food selected', async () => {
      const user = userEvent.setup()
      render(<FoodPage />)
      
      await user.click(screen.getByRole('button', { name: 'Log Food' }))
      
      const submitButton = screen.getByRole('button', { name: 'Log Food' })
      expect(submitButton).toBeDisabled()
    })

    test('closes modal when cancel is clicked', async () => {
      const user = userEvent.setup()
      render(<FoodPage />)
      
      await user.click(screen.getByRole('button', { name: 'Log Food' }))
      expect(screen.getByRole('dialog')).toBeInTheDocument()
      
      await user.click(screen.getByRole('button', { name: 'Cancel' }))
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    })
  })

  /* Test form inputs */
  describe('Form Inputs', () => {
    test('allows user to enter food name', async () => {
      const user = userEvent.setup()
      render(<FoodPage />)
      
      await user.click(screen.getByRole('button', { name: 'Log Food' }))
      
      const foodInput = screen.getByLabelText('What did you eat?')
      await user.type(foodInput, 'banana')
      
      expect(foodInput).toHaveValue('banana')
    })

    test('allows user to change amount', async () => {
      const user = userEvent.setup()
      render(<FoodPage />)
      
      await user.click(screen.getByRole('button', { name: 'Log Food' }))
      
      const amountInput = screen.getByLabelText('Amount (grams)')
      await user.clear(amountInput)
      await user.type(amountInput, '150')
      
      expect(amountInput).toHaveValue(150)
    })

    test('validates required fields', async () => {
      const user = userEvent.setup()
      render(<FoodPage />)
      
      await user.click(screen.getByRole('button', { name: 'Log Food' }))
      
      const foodInput = screen.getByLabelText('What did you eat?')
      const amountInput = screen.getByLabelText('Amount (grams)')
      
      expect(foodInput).toHaveAttribute('required')
      expect(amountInput).toHaveAttribute('required')
      expect(amountInput).toHaveAttribute('min', '1')
    })
  })

  /* Test food search functionality */
  describe('Food Search', () => {
    test('triggers search when search button is clicked', async () => {
      const user = userEvent.setup()
      const mockResponse = {
        foods: [
          {
            fdcId: '12345',
            description: 'Banana, raw',
            foodNutrients: [
              { nutrientName: 'Energy', value: 89, unitName: 'KCAL' }
            ]
          }
        ]
      }
      
      mockFetch.mockResolvedValueOnce({
        json: () => Promise.resolve(mockResponse)
      } as Response)
      
      render(<FoodPage />)
      
      await user.click(screen.getByRole('button', { name: 'Log Food' }))
      await user.type(screen.getByLabelText('What did you eat?'), 'banana')
      await user.click(screen.getByRole('button', { name: 'Search' }))
      
      await waitFor(() => {
        expect(screen.getByText('Search Results:')).toBeInTheDocument()
      })
    })

    test('displays search results', async () => {
      const user = userEvent.setup()
      const mockResponse = {
        foods: [
          {
            fdcId: '12345',
            description: 'Banana, raw',
            foodNutrients: [
              { nutrientName: 'Energy', value: 89, unitName: 'KCAL' },
              { nutrientName: 'Protein', value: 1.1, unitName: 'G' }
            ]
          }
        ]
      }
      
      mockFetch.mockResolvedValueOnce({
        json: () => Promise.resolve(mockResponse)
      } as Response)
      
      render(<FoodPage />)
      
      await user.click(screen.getByRole('button', { name: 'Log Food' }))
      await user.type(screen.getByLabelText('What did you eat?'), 'banana')
      await user.click(screen.getByRole('button', { name: 'Search' }))
      
      await waitFor(() => {
        expect(screen.getByText('Banana, raw')).toBeInTheDocument()
        expect(screen.getByText('Calories: 89KCAL')).toBeInTheDocument()
        expect(screen.getByText('Protein: 1.1G')).toBeInTheDocument()
      })
    })

    test('enables submit button when food is selected', async () => {
      const user = userEvent.setup()
      const mockResponse = {
        foods: [
          {
            fdcId: '12345',
            description: 'Banana, raw',
            foodNutrients: [
              { nutrientName: 'Energy', value: 89, unitName: 'KCAL' }
            ]
          }
        ]
      }
      
      mockFetch.mockResolvedValueOnce({
        json: () => Promise.resolve(mockResponse)
      } as Response)
      
      render(<FoodPage />)
      
      await user.click(screen.getByRole('button', { name: 'Log Food' }))
      await user.type(screen.getByLabelText('What did you eat?'), 'banana')
      await user.click(screen.getByRole('button', { name: 'Search' }))
      
      await waitFor(() => {
        expect(screen.getByText('Banana, raw')).toBeInTheDocument()
      })
      
      await user.click(screen.getByText('Banana, raw'))
      
      const submitButton = screen.getByRole('button', { name: 'Log Food' })
      expect(submitButton).not.toBeDisabled()
    })

    test('handles search errors gracefully', async () => {
      const user = userEvent.setup()
      mockFetch.mockRejectedValueOnce(new Error('API Error'))
      
      render(<FoodPage />)
      
      await user.click(screen.getByRole('button', { name: 'Log Food' }))
      await user.type(screen.getByLabelText('What did you eat?'), 'banana')
      await user.click(screen.getByRole('button', { name: 'Search' }))
      
      await waitFor(() => {
        expect(screen.queryByText('Search Results:')).not.toBeInTheDocument()
      })
    })
  })

  /* Test Firebase integration */
  describe('Firebase Integration', () => {
    test('submits food entry to Firestore', async () => {
      const user = userEvent.setup()
      mockAddDoc.mockResolvedValueOnce({ id: 'test-doc-id' } as any)
      
      const mockFood = {
        fdcId: '12345',
        description: 'Banana, raw',
        foodNutrients: [
          { nutrientName: 'Energy', value: 89, unitName: 'KCAL' },
          { nutrientName: 'Protein', value: 1.1, unitName: 'G' }
        ]
      }
      
      mockFetch.mockResolvedValueOnce({
        json: () => Promise.resolve({ foods: [mockFood] })
      } as Response)
      
      render(<FoodPage />)
      
      await user.click(screen.getByRole('button', { name: 'Log Food' }))
      await user.type(screen.getByLabelText('What did you eat?'), 'banana')
      await user.click(screen.getByRole('button', { name: 'Search' }))
      
      await waitFor(() => screen.getByText('Banana, raw'))
      await user.click(screen.getByText('Banana, raw'))
      
      await user.click(screen.getByRole('button', { name: 'Log Food' }))
      
      await waitFor(() => {
        expect(mockAddDoc).toHaveBeenCalled()
      })
      
      const [collection, data] = mockAddDoc.mock.calls[0]
      expect(data).toEqual(
        expect.objectContaining({
          userId: 'test-user-123',
          food: 'Banana, raw',
          amount: 100,
          macros: expect.objectContaining({
            Calories: { value: 89, unit: 'KCAL' },
            Protein: { value: 1.1, unit: 'G' }
          })
        })
      )
    })

    test('shows loading state during submission', async () => {
      const user = userEvent.setup()
      mockAddDoc.mockImplementation(() => 
        new Promise(resolve => setTimeout(resolve, 100))
      )
      
      const mockFood = {
        fdcId: '12345',
        description: 'Banana, raw',
        foodNutrients: [
          { nutrientName: 'Energy', value: 89, unitName: 'KCAL' }
        ]
      }
      
      mockFetch.mockResolvedValueOnce({
        json: () => Promise.resolve({ foods: [mockFood] })
      } as Response)
      
      render(<FoodPage />)
      
      await user.click(screen.getByRole('button', { name: 'Log Food' }))
      await user.type(screen.getByLabelText('What did you eat?'), 'banana')
      await user.click(screen.getByRole('button', { name: 'Search' }))
      
      await waitFor(() => screen.getByText('Banana, raw'))
      await user.click(screen.getByText('Banana, raw'))
      await user.click(screen.getByRole('button', { name: 'Log Food' }))
      
      expect(screen.getByRole('button', { name: 'Logging...' })).toBeInTheDocument()
      
      await waitFor(() => {
        expect(screen.queryByRole('button', { name: 'Logging...' })).not.toBeInTheDocument()
      })
    })
  })

  /* Test navigation */
  describe('Navigation', () => {
    test('navigates back to dashboard when back button is clicked', async () => {
      const user = userEvent.setup()
      render(<FoodPage />)
      
      await user.click(screen.getByText('← Back to Dashboard'))
      
      expect(mockRouter.push).toHaveBeenCalledWith('/home')
    })
  })
})