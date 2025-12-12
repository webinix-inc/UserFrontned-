import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useDispatch, useSelector } from 'react-redux';
import { FaArrowLeft, FaLock, FaCheckCircle } from 'react-icons/fa';
import { selectCartItems, selectCartTotal, selectCartCurrency, clearCart } from '../store/slices/cartSlice';
import axios from 'axios';
import { toast } from 'react-toastify';
import { API_URL } from '../config/api';
import PhoneVerification from '../components/auth/PhoneVerification';

const CheckoutPage = () => {
  const navigate = useNavigate();
  const dispatch = useDispatch();
  const cartItems = useSelector(selectCartItems);
  const cartTotal = useSelector(selectCartTotal);
  const currency = useSelector(selectCartCurrency);
  const settings = useSelector((state) => state.settings.data);

  const [loading, setLoading] = useState(false);
  const [orderPlaced, setOrderPlaced] = useState(false);
  const [orderNumber, setOrderNumber] = useState('');
  const [phoneVerified, setPhoneVerified] = useState(false);
  const [showPhoneVerification, setShowPhoneVerification] = useState(false);
  const [firebaseIdToken, setFirebaseIdToken] = useState(null);
  const [formData, setFormData] = useState({
    name: '',
    email: '',
    phone: '',
    address: {
      street: '',
      city: '',
      state: '',
      zipCode: '',
      country: 'India'
    },
    notes: ''
  });


  useEffect(() => {
    if (cartItems.length === 0 && !orderPlaced) {
      toast.info('Your cart is empty');
      navigate('/products');
    }
  }, [cartItems, navigate, orderPlaced]);

  const handleInputChange = (e) => {
    const { name, value } = e.target;
    if (name.startsWith('address.')) {
      const addressField = name.split('.')[1];
      setFormData({
        ...formData,
        address: {
          ...formData.address,
          [addressField]: value
        }
      });
    } else {
      setFormData({
        ...formData,
        [name]: value
      });
    }
  };

  const calculateSubtotal = () => {
    return cartItems.reduce((sum, item) => {
      const itemPrice = item.product.discountedPrice || item.product.price;
      return sum + (itemPrice * item.quantity);
    }, 0);
  };

  const calculateShipping = () => {
    const shippingConfig = settings?.shipping;
    if (!shippingConfig) {
      // Fallback to default
      return cartTotal >= 5000 ? 0 : 100;
    }

    const pricingRules = shippingConfig.pricingRules || {};
    const freeShippingThreshold = pricingRules.freeShippingThreshold || 5000;
    
    // Check free shipping threshold first
    if (cartTotal >= freeShippingThreshold) {
      return 0;
    }

    let shippingPrice = pricingRules.basePrice || 100;

    // Calculate total weight and dimensions from cart items
    let totalWeight = 0;
    let maxTotalDimension = 0;

    cartItems.forEach(item => {
      const product = item.product;
      const quantity = item.quantity;
      
      // Calculate weight
      if (product.weight) {
        totalWeight += (product.weight * quantity);
      }
      
      // Calculate max total dimension (L + W + H)
      if (product.dimensions) {
        const dim = product.dimensions;
        const totalDim = (dim.length || 0) + (dim.width || 0) + (dim.height || 0);
        if (totalDim > maxTotalDimension) {
          maxTotalDimension = totalDim;
        }
      }
    });

    // Apply weight-based pricing if enabled
    if (pricingRules.weightBased?.enabled && totalWeight > 0) {
      const weightPrice = totalWeight * (pricingRules.weightBased.pricePerKg || 50);
      if (weightPrice > shippingPrice) {
        shippingPrice = weightPrice;
      }
    }

    // Apply size-based pricing if enabled
    if (pricingRules.sizeBased?.enabled && maxTotalDimension > 0) {
      // Sort tiers by maxDimension (ascending) and find first matching tier
      const tiers = [...(pricingRules.sizeBased.tiers || [])].sort((a, b) => 
        (a.maxDimension || 0) - (b.maxDimension || 0)
      );
      
      for (const tier of tiers) {
        if (maxTotalDimension <= (tier.maxDimension || 0)) {
          if (tier.price > shippingPrice) {
            shippingPrice = tier.price;
          }
          break;
        }
      }
    }

    return Math.round(shippingPrice);
  };

  const calculateTax = () => {
    // 18% GST
    return Math.round(cartTotal * 0.18);
  };

  const calculateTotal = () => {
    return cartTotal + calculateShipping() + calculateTax();
  };

  // Handle phone verification success
  const handlePhoneVerificationSuccess = async (idToken, firebaseUser) => {
    setFirebaseIdToken(idToken);
    setPhoneVerified(true);
    setShowPhoneVerification(false);
    
    // Verify token with backend and optionally create/update user
    try {
      await axios.post(`${API_URL}/api/firebase-auth/verify-token`, {
        idToken
      });
    } catch (error) {
      console.error('Error verifying token with backend:', error);
      // Continue anyway - verification is done on frontend
    }
  };

  // Handle phone number change - reset verification
  const handlePhoneChange = (e) => {
    const newPhone = e.target.value;
    const oldPhone = formData.phone;
    setFormData({ ...formData, phone: newPhone });
    if (phoneVerified && newPhone !== oldPhone) {
      setPhoneVerified(false);
      setFirebaseIdToken(null);
      setShowPhoneVerification(false);
    }
  };

  // Trigger phone verification when phone number is entered
  useEffect(() => {
    if (formData.phone && formData.phone.length >= 10 && !phoneVerified && !showPhoneVerification) {
      // Auto-show verification after user stops typing for 1 second
      const timer = setTimeout(() => {
        setShowPhoneVerification(true);
      }, 1000);
      return () => clearTimeout(timer);
    }
  }, [formData.phone, phoneVerified, showPhoneVerification]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    
    if (!formData.name || !formData.email || !formData.phone || 
        !formData.address.street || !formData.address.city || 
        !formData.address.state || !formData.address.zipCode) {
      toast.error('Please fill in all required fields');
      return;
    }

    // Check if phone is verified
    if (!phoneVerified) {
      toast.error('Please verify your phone number before placing the order');
      setShowPhoneVerification(true);
      return;
    }

    setLoading(true);
    try {
      // Prepare order items
      const items = cartItems.map(item => ({
        product: item.product._id,
        name: item.product.name,
        quantity: item.quantity,
        price: item.product.price,
        currency: item.product.currency,
        discount: item.product.discount || 0,
        discountedPrice: item.product.discountedPrice || item.product.price
      }));

      const orderData = {
        customer: {
          name: formData.name,
          email: formData.email,
          phone: formData.phone,
          address: formData.address
        },
        items,
        subtotal: calculateSubtotal(),
        shipping: calculateShipping(),
        tax: calculateTax(),
        discount: 0,
        total: calculateTotal(),
        currency,
        notes: formData.notes,
        payment: {
          method: 'razorpay',
          status: 'pending'
        }
      };

      const response = await axios.post(`${API_URL}/api/orders`, orderData);
      const order = response.data.data;

      setOrderNumber(order.orderNumber);
      setOrderPlaced(true);
      dispatch(clearCart());
      toast.success('Order placed successfully!');

      // Redirect to order confirmation or WhatsApp
      setTimeout(() => {
        const whatsappMessage = encodeURIComponent(
          `Order Confirmation: ${order.orderNumber}\n\n` +
          `Items:\n${cartItems.map(item => `- ${item.product.name} x${item.quantity}`).join('\n')}\n\n` +
          `Total: ${currency === 'USD' ? '$' : currency === 'EUR' ? '€' : '₹'}${calculateTotal().toLocaleString()}\n\n` +
          `Customer: ${formData.name}\nEmail: ${formData.email}\nPhone: ${formData.phone}`
        );
        if (settings?.whatsappLink) {
          window.open(`${settings.whatsappLink}?text=${whatsappMessage}`, '_blank');
        } else {
          toast.error('WhatsApp link not configured');
        }
      }, 2000);
    } catch (error) {
      console.error('Order error:', error);
      toast.error(error.response?.data?.message || 'Failed to place order. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  const currencySymbol = currency === 'USD' ? '$' : currency === 'EUR' ? '€' : '₹';

  if (orderPlaced) {
    return (
      <div className="container mx-auto px-4 py-12">
        <div className="max-w-2xl mx-auto text-center">
          <div className="bg-green-100 rounded-full w-20 h-20 flex items-center justify-center mx-auto mb-6">
            <FaCheckCircle className="text-5xl text-green-600" />
          </div>
          <h1 className="text-4xl font-bold text-gray-900 mb-4">Order Placed Successfully!</h1>
          <p className="text-xl text-gray-600 mb-8">
            Your order number is: <strong className="text-primary">{orderNumber}</strong>
          </p>
          <p className="text-gray-700 mb-8">
            We've sent the order details to your WhatsApp. Our team will contact you shortly to confirm your order.
          </p>
          <div className="flex gap-4 justify-center">
            <button
              onClick={() => navigate('/products')}
              className="bg-primary text-white px-8 py-3 rounded-lg hover:bg-primary-dark transition font-semibold"
            >
              Continue Shopping
            </button>
            <button
              onClick={() => navigate('/')}
              className="bg-gray-200 text-gray-700 px-8 py-3 rounded-lg hover:bg-gray-300 transition font-semibold"
            >
              Go to Home
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="container mx-auto px-4 py-8">
      <button
        onClick={() => navigate(-1)}
        className="flex items-center gap-2 text-gray-600 hover:text-primary mb-6 transition"
      >
        <FaArrowLeft />
        Back to Cart
      </button>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        {/* Checkout Form */}
        <div className="lg:col-span-2">
          <h1 className="text-3xl font-bold text-gray-900 mb-6">Checkout</h1>
          
          <form onSubmit={handleSubmit} className="space-y-6">
            {/* Customer Information */}
            <div className="bg-white rounded-lg shadow-md p-6">
              <h2 className="text-xl font-semibold mb-4">Customer Information</h2>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Full Name *
                  </label>
                  <input
                    type="text"
                    name="name"
                    value={formData.name}
                    onChange={handleInputChange}
                    required
                    className="w-full px-4 py-2 border rounded-lg focus:ring-2 focus:ring-primary focus:border-transparent"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Email *
                  </label>
                  <input
                    type="email"
                    name="email"
                    value={formData.email}
                    onChange={handleInputChange}
                    required
                    className="w-full px-4 py-2 border rounded-lg focus:ring-2 focus:ring-primary focus:border-transparent"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Phone Number *
                    {phoneVerified && (
                      <span className="ml-2 text-green-600 text-xs">
                        ✓ Verified
                      </span>
                    )}
                  </label>
                  <input
                    type="tel"
                    name="phone"
                    value={formData.phone}
                    onChange={handlePhoneChange}
                    required
                    className={`w-full px-4 py-2 border rounded-lg focus:ring-2 focus:ring-primary focus:border-transparent ${
                      phoneVerified ? 'border-green-500 bg-green-50' : ''
                    }`}
                    placeholder="Enter 10-digit phone number"
                  />
                  {formData.phone && formData.phone.length >= 10 && !phoneVerified && (
                    <button
                      type="button"
                      onClick={() => setShowPhoneVerification(true)}
                      className="mt-2 text-sm text-primary hover:text-primary-dark font-medium"
                    >
                      {showPhoneVerification ? 'Hide Verification' : 'Verify Phone Number'}
                    </button>
                  )}
                </div>
                {showPhoneVerification && formData.phone && formData.phone.length >= 10 && !phoneVerified && (
                  <div className="col-span-2 mt-2">
                    <PhoneVerification
                      phoneNumber={formData.phone}
                      onVerificationSuccess={handlePhoneVerificationSuccess}
                      onCancel={() => setShowPhoneVerification(false)}
                    />
                  </div>
                )}
              </div>
            </div>

            {/* Shipping Address */}
            <div className="bg-white rounded-lg shadow-md p-6">
              <h2 className="text-xl font-semibold mb-4">Shipping Address</h2>
              <div className="space-y-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Street Address *
                  </label>
                  <input
                    type="text"
                    name="address.street"
                    value={formData.address.street}
                    onChange={handleInputChange}
                    required
                    className="w-full px-4 py-2 border rounded-lg focus:ring-2 focus:ring-primary focus:border-transparent"
                  />
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-2">
                      City *
                    </label>
                    <input
                      type="text"
                      name="address.city"
                      value={formData.address.city}
                      onChange={handleInputChange}
                      required
                      className="w-full px-4 py-2 border rounded-lg focus:ring-2 focus:ring-primary focus:border-transparent"
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-2">
                      State *
                    </label>
                    <input
                      type="text"
                      name="address.state"
                      value={formData.address.state}
                      onChange={handleInputChange}
                      required
                      className="w-full px-4 py-2 border rounded-lg focus:ring-2 focus:ring-primary focus:border-transparent"
                    />
                  </div>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-2">
                      Zip Code *
                    </label>
                    <input
                      type="text"
                      name="address.zipCode"
                      value={formData.address.zipCode}
                      onChange={handleInputChange}
                      required
                      className="w-full px-4 py-2 border rounded-lg focus:ring-2 focus:ring-primary focus:border-transparent"
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-2">
                      Country
                    </label>
                    <input
                      type="text"
                      name="address.country"
                      value={formData.address.country}
                      onChange={handleInputChange}
                      className="w-full px-4 py-2 border rounded-lg focus:ring-2 focus:ring-primary focus:border-transparent"
                    />
                  </div>
                </div>
              </div>
            </div>

            {/* Order Notes */}
            <div className="bg-white rounded-lg shadow-md p-6">
              <h2 className="text-xl font-semibold mb-4">Order Notes (Optional)</h2>
              <textarea
                name="notes"
                value={formData.notes}
                onChange={handleInputChange}
                rows="4"
                placeholder="Any special instructions or notes for your order..."
                className="w-full px-4 py-2 border rounded-lg focus:ring-2 focus:ring-primary focus:border-transparent"
              />
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full bg-primary text-white py-4 rounded-lg hover:bg-primary-dark transition font-semibold text-lg flex items-center justify-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {loading ? (
                'Processing...'
              ) : (
                <>
                  <FaLock />
                  Place Order
                </>
              )}
            </button>
          </form>
        </div>

        {/* Order Summary */}
        <div className="lg:col-span-1">
          <div className="bg-white rounded-lg shadow-md p-6 sticky top-4">
            <h2 className="text-xl font-semibold mb-4">Order Summary</h2>
            
            {/* Cart Items */}
            <div className="space-y-3 mb-6 max-h-64 overflow-y-auto">
              {cartItems.map((item) => {
                const itemPrice = item.product.discountedPrice || item.product.price;
                const itemTotal = itemPrice * item.quantity;
                return (
                  <div key={item.product._id} className="flex gap-3 pb-3 border-b">
                    <img
                      src={item.product.images?.[0] || 'https://via.placeholder.com/100'}
                      alt={item.product.name}
                      className="w-16 h-16 object-cover rounded"
                    />
                    <div className="flex-1">
                      <h3 className="font-semibold text-sm line-clamp-2">{item.product.name}</h3>
                      <p className="text-xs text-gray-600">Qty: {item.quantity}</p>
                      <p className="text-sm font-semibold text-primary">
                        {currencySymbol}{itemTotal.toLocaleString()}
                      </p>
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Price Breakdown */}
            <div className="space-y-2 mb-4">
              <div className="flex justify-between text-gray-600">
                <span>Subtotal:</span>
                <span>{currencySymbol}{calculateSubtotal().toLocaleString()}</span>
              </div>
              <div className="flex justify-between text-gray-600">
                <span>Shipping:</span>
                <span>
                  {calculateShipping() === 0 ? (
                    <span className="text-green-600">Free</span>
                  ) : (
                    currencySymbol + calculateShipping().toLocaleString()
                  )}
                </span>
              </div>
              <div className="flex justify-between text-gray-600">
                <span>Tax (GST 18%):</span>
                <span>{currencySymbol}{calculateTax().toLocaleString()}</span>
              </div>
              <div className="border-t pt-2 flex justify-between text-lg font-bold">
                <span>Total:</span>
                <span className="text-primary">{currencySymbol}{calculateTotal().toLocaleString()}</span>
              </div>
            </div>

            {calculateShipping() === 0 && (
              <p className="text-sm text-green-600 font-semibold mb-4">
                🎉 Free shipping on orders above {currencySymbol}5,000!
              </p>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

export default CheckoutPage;

