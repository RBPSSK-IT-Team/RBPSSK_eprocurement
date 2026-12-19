const express=require('express');const router=express.Router();
const {authenticateToken}=require('../middleware/auth.middleware');const {authorizeRoles}=require('../middleware/role.middleware');
const {getDiscount,saveDiscount}=require('../controllers/chairmanSupplierDiscount.controller');
const chairmanOnly=[authenticateToken,authorizeRoles('PURCHASE_COMMITTEE_CHAIRMAN')];
router.get('/:meetingId/:enquiryId/:supplierId',...chairmanOnly,getDiscount);
router.put('/:meetingId/:enquiryId/:supplierId',...chairmanOnly,saveDiscount);
module.exports=router;
