/**
 * Debug script to check environment variables
 * Run: node testEnv.js
 */
import dotenv from 'dotenv';

// Load environment variables
dotenv.config();

console.log('\n=== Environment Variables Debug ===\n');
console.log('GEMINI_API_KEY:', process.env.GEMINI_API_KEY ? '✅ Set (length: ' + process.env.GEMINI_API_KEY.length + ')' : '❌ Not set');
console.log('PORT:', process.env.PORT || 'Not set');
console.log('MONGODB_URI:', process.env.MONGODB_URI ? '✅ Set' : '❌ Not set');
console.log('JWT_SECRET:', process.env.JWT_SECRET ? '✅ Set' : '❌ Not set');
console.log('\n=== All Environment Variables ===\n');
console.log(Object.keys(process.env).filter(key => !key.startsWith('npm_')).join(', '));
console.log('\n');

if (process.env.GEMINI_API_KEY) {
    console.log('✅ GEMINI_API_KEY is properly loaded!');
    console.log('First 20 characters:', process.env.GEMINI_API_KEY.substring(0, 20) + '...');
} else {
    console.log('❌ GEMINI_API_KEY is NOT loaded');
    console.log('\nTroubleshooting steps:');
    console.log('1. Make sure .env file exists in backend/ folder');
    console.log('2. Check for typos: GEMINI_API_KEY (exact case)');
    console.log('3. Make sure no spaces around = sign');
    console.log('4. No quotes around the value');
    console.log('5. File should be named exactly: .env (not .env.txt)');
}
