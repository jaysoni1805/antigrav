// ==========================================
// Bhopal Fitness Centre GYM – MAIN JAVASCRIPT
// ==========================================

// --- NAVBAR SCROLL EFFECT ---
const navbar = document.getElementById('navbar');
window.addEventListener('scroll', () => {
  if (window.scrollY > 60) {
    navbar.classList.add('scrolled');
  } else {
    navbar.classList.remove('scrolled');
  }
});

// --- INTERSECTION OBSERVER (Scroll Animations) ---
const animatedEls = document.querySelectorAll('.reveal-up, .reveal-left, .reveal-right');

const observer = new IntersectionObserver((entries) => {
  entries.forEach(entry => {
    if (entry.isIntersecting) {
      entry.target.classList.add('visible');
    }
  });
}, {
  threshold: 0.12,
  rootMargin: '0px 0px -60px 0px'
});

animatedEls.forEach(el => observer.observe(el));

// --- COUNTER ANIMATION ---
function animateCounter(el) {
  const target = parseInt(el.getAttribute('data-target'));
  const duration = 2000;
  const step = target / (duration / 16);
  let current = 0;

  const update = () => {
    current += step;
    if (current < target) {
      el.textContent = Math.floor(current);
      requestAnimationFrame(update);
    } else {
      el.textContent = target.toLocaleString();
    }
  };
  update();
}

const statsObs = new IntersectionObserver((entries) => {
  entries.forEach(entry => {
    if (entry.isIntersecting) {
      const counters = entry.target.querySelectorAll('.stat-num');
      counters.forEach(c => animateCounter(c));
      statsObs.unobserve(entry.target);
    }
  });
}, { threshold: 0.4 });

const heroStats = document.querySelector('.hero-stats');
if (heroStats) statsObs.observe(heroStats);

// --- SMOOTH SCROLL FOR ANCHOR LINKS ---
document.querySelectorAll('a[href^="#"]').forEach(link => {
  link.addEventListener('click', function (e) {
    const href = this.getAttribute('href');
    if (href === '#') return;

    const target = document.querySelector(href);
    if (target) {
      e.preventDefault();
      const offset = 80;
      const top = target.getBoundingClientRect().top + window.scrollY - offset;
      window.scrollTo({ top, behavior: 'smooth' });
    }
  });
});

// --- HAMBURGER MENU (Mobile) ---
const hamburger = document.getElementById('hamburger');
if (hamburger) {
  hamburger.addEventListener('click', () => {
    const navLinks = document.querySelector('.nav-links');
    if (!navLinks) return;

    if (navLinks.style.display === 'flex') {
      navLinks.style.display = '';
      navLinks.style.position = '';
      navLinks.style.flexDirection = '';
      navLinks.style.top = '';
      navLinks.style.left = '';
      navLinks.style.right = '';
      navLinks.style.backgroundColor = '';
      navLinks.style.padding = '';
      navLinks.style.zIndex = '';
    } else {
      navLinks.style.display = 'flex';
      navLinks.style.flexDirection = 'column';
      navLinks.style.position = 'fixed';
      navLinks.style.top = '70px';
      navLinks.style.left = '0';
      navLinks.style.right = '0';
      navLinks.style.backgroundColor = 'rgba(10,10,12,0.97)';
      navLinks.style.padding = '24px';
      navLinks.style.zIndex = '999';
      navLinks.style.gap = '20px';
      navLinks.style.borderBottom = '1px solid rgba(255,94,26,0.2)';
    }
  });
}

// --- MEMBERSHIP MODAL ---
let currentPlan = '';
let currentPrice = '';

function openModal(plan, price) {
  currentPlan = plan;
  currentPrice = price;
  const overlay = document.getElementById('modal-overlay');
  const planText = document.getElementById('modal-plan-text');
  planText.textContent = `Selected Plan: ${plan} — ${price}`;
  overlay.classList.add('active');
  document.body.style.overflow = 'hidden';

  // Clear previous form
  document.getElementById('modal-form').reset();

  // Auto-format card number
  const cardInput = document.getElementById('m-card');
  cardInput.addEventListener('input', formatCardNumber);

  const expiryInput = document.getElementById('m-expiry');
  expiryInput.addEventListener('input', formatExpiry);
}

function closeModal() {
  const overlay = document.getElementById('modal-overlay');
  overlay.classList.remove('active');
  document.body.style.overflow = '';
}

function formatCardNumber(e) {
  let val = e.target.value.replace(/\D/g, '').substring(0, 16);
  val = val.replace(/(.{4})/g, '$1 ').trim();
  e.target.value = val;
}

function formatExpiry(e) {
  let val = e.target.value.replace(/\D/g, '').substring(0, 4);
  if (val.length >= 2) val = val.substring(0, 2) + '/' + val.substring(2);
  e.target.value = val;
}

function handlePurchase(e) {
  e.preventDefault();

  const name = document.getElementById('m-name').value.trim();
  const email = document.getElementById('m-email').value.trim();
  const phone = document.getElementById('m-phone').value.trim();
  const btn = e.target.querySelector('button[type="submit"]');

  btn.textContent = 'Processing...';
  btn.disabled = true;

  // Step 1: Create Razorpay Order via backend
  fetch('/api/create-order', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ plan: currentPlan, price: currentPrice, name, email, phone })
  })
    .then(res => res.json())
    .then(data => {
      if (!data.success) throw new Error(data.message);

      // Step 2: Open Razorpay Checkout
      const options = {
        key: data.key,
        amount: data.amount,
        currency: data.currency,
        name: 'Bhopal Fitness Centre',
        description: `${currentPlan} Membership`,
        order_id: data.orderId,
        prefill: { name, email, contact: phone },
        theme: { color: '#ff5e1a' },
        handler: function (response) {
          // Step 3: Verify Payment & Save Member
          fetch('/api/verify-payment', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              razorpay_order_id: response.razorpay_order_id,
              razorpay_payment_id: response.razorpay_payment_id,
              razorpay_signature: response.razorpay_signature,
              name, email, phone,
              plan: currentPlan,
              price: currentPrice
            })
          })
            .then(r => r.json())
            .then(result => {
              closeModal();
              if (result.success) {
                showToast(`🎉 Welcome to Bhopal Fitness Centre! Check your email for confirmation.`);
              } else {
                showToast(`⚠️ Payment received but verification failed. Contact us.`);
              }
            });
        },
        modal: {
          ondismiss: () => {
            btn.textContent = 'Confirm Purchase';
            btn.disabled = false;
          }
        }
      };

      const rzp = new Razorpay(options);
      rzp.open();
      closeModal();
    })
    .catch(err => {
      console.error(err);
      showToast('⚠️ Could not connect to server. Please try again.');
      btn.textContent = 'Confirm Purchase';
      btn.disabled = false;
    });
}

// --- CONTACT FORM ---
function handleFormSubmit(e) {
  e.preventDefault();
  const btn = e.submitter;
  const original = btn.textContent;
  btn.textContent = 'Sending...';
  btn.disabled = true;

  const payload = {
    name: document.getElementById('form-name').value,
    email: document.getElementById('form-email').value,
    phone: document.getElementById('form-phone').value,
    plan: document.getElementById('form-plan').value,
    message: document.getElementById('form-message').value,
  };

  // 1. Send email via FormSubmit.co using basic URLSearchParams to avoid CORS/Preflight issues
  const formData = new URLSearchParams();
  formData.append('_subject', `📬 New Gym Enquiry from ${payload.name}`);
  formData.append('Name', payload.name);
  formData.append('Email', payload.email);
  formData.append('Phone', payload.phone);
  formData.append('Plan', payload.plan);
  formData.append('Message', payload.message);
  formData.append('_captcha', 'false'); // Disable captcha to allow background fetch

  const emailPromise = fetch('https://formsubmit.co/badmosh559@gmail.com', {
    method: 'POST',
    body: formData
  });

  // 2. Save to our local Admin Database
  const dbPromise = fetch('/api/contact', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload)
  });

  Promise.all([emailPromise, dbPromise])
    .then(() => {
      showToast('✅ Message sent! We\'ll get back to you shortly.');
      e.target.reset();
    })
    .catch(() => {
      showToast('⚠️ Message saved, but email delivery might be delayed.');
    })
    .finally(() => {
      btn.textContent = original;
      btn.disabled = false;
    });
}

// --- TOAST ---
function showToast(message) {
  const toast = document.getElementById('toast');
  toast.textContent = message;
  toast.classList.add('show');
  setTimeout(() => toast.classList.remove('show'), 4000);
}

// --- PARALLAX HERO GRID ---
window.addEventListener('scroll', () => {
  const scrollY = window.scrollY;
  const hero = document.querySelector('.hero');
  if (hero && scrollY < window.innerHeight) {
    hero.style.setProperty('--scroll-offset', `${scrollY * 0.4}px`);
  }
});

// --- ACTIVE NAV LINK ON SCROLL ---
const sections = document.querySelectorAll('section[id]');
const navLinkEls = document.querySelectorAll('.nav-links a');

const sectionObserver = new IntersectionObserver((entries) => {
  entries.forEach(entry => {
    if (entry.isIntersecting) {
      const id = entry.target.getAttribute('id');
      navLinkEls.forEach(link => {
        link.style.color = link.getAttribute('href') === `#${id}`
          ? 'var(--clr-primary)'
          : '';
      });
    }
  });
}, { threshold: 0.4 });

sections.forEach(s => sectionObserver.observe(s));

// --- FEATURE CARD HOVER TILT ---
document.querySelectorAll('.feature-card, .pricing-card, .testimonial-card').forEach(card => {
  card.addEventListener('mousemove', (e) => {
    const rect = card.getBoundingClientRect();
    const x = e.clientX - rect.left - rect.width / 2;
    const y = e.clientY - rect.top - rect.height / 2;
    const tiltX = (y / rect.height) * 6;
    const tiltY = -(x / rect.width) * 6;
    card.style.transform = `perspective(1000px) rotateX(${tiltX}deg) rotateY(${tiltY}deg) translateY(-8px)`;
  });
  card.addEventListener('mouseleave', () => {
    card.style.transform = '';
  });
});
