const User = require('../models/User');
const bcrypt = require('bcryptjs');

async function seedAdmin() {
  try {
    const adminEmail = 'admin@orizon.com';
    const adminPassword = 'admin123';

    const existingAdmin = await User.findOne({ email: adminEmail });
    if (!existingAdmin) {
      console.log('👤 No admin user found in database. Seeding default admin...');
      const admin = await User.create({
        name: 'System Admin',
        email: adminEmail,
        password: adminPassword,
        phone: '9999999999',
        city: 'Delhi',
        state: 'Delhi',
        pincode: '110001',
        address: 'Orizon HQ, Connaught Place',
        bio: 'System Administrator for Orizon Trading Platform',
        role: 'admin',
        credits: 999999
      });
      console.log('✅ Admin user successfully seeded:');
      console.log(`   Email: ${admin.email}`);
      console.log(`   Password: ${adminPassword}`);
      console.log(`   Role: ${admin.role}`);
    } else {
      console.log('ℹ️ Admin user already exists. Updating/syncing credentials...');
      const salt = await bcrypt.genSalt(12);
      const hashedPassword = await bcrypt.hash(adminPassword, salt);
      await User.findByIdAndUpdate(existingAdmin.id, { 
        password: hashedPassword,
        role: 'admin'
      });
      console.log('✅ Admin password synced successfully to: admin123');
    }
  } catch (error) {
    console.error('❌ Error seeding/syncing admin user:', error.message);
  }
}

module.exports = { seedAdmin };
