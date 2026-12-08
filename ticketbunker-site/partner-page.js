import {wireShare} from './event-share.js?v=20261124-adventures';
import './coupon-match.js?v=20261208-details';
import {wireNextStep} from './next-step.js?v=20261208';
const data = document.getElementById('listing-data');
if (data) { const item = JSON.parse(data.textContent); wireShare(document.querySelector('.social-share'), item); wireNextStep(item); }
